/** Prepare Codex input parts from bounded bytes. Never give a decoder a user-supplied path or URL. */
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdtemp, open, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

export const MEDIA_LIMIT = 128 * 1024 * 1024
export const PAGE_BYTES = 24 * 1024 * 1024
const FRAME_COUNT = 12
const PAGE_SECONDS = 600
export type MediaPart = { text: string } | { mime: string; data: Buffer }
export interface PreparedMedia {
  summary: string
  parts: MediaPart[]
}

/** Preserve an entire supported audio stream when no trimming or conversion is needed. */
export function originalAudio(bytes: Buffer, name: string): string | undefined {
  if (bytes.length > PAGE_BYTES) return
  const header = bytes.toString('latin1', 0, 12)
  if (header.startsWith('RIFF') && header.endsWith('WAVE')) return 'audio/wav'
  if (header.startsWith('OggS')) return 'audio/ogg'
  if (/\.mp3$/i.test(name) && (header.startsWith('ID3') || (bytes[0] === 255 && (bytes[1]! & 0xe0) === 0xe0))) return 'audio/mpeg'
  if (/\.m4a$/i.test(name) && header.slice(4, 8) === 'ftyp') return 'audio/mp4'
  if (/\.webm$/i.test(name) && bytes.subarray(0, 4).toString('hex') === '1a45dfa3') return 'audio/webm'
}

/** An inherited seekable descriptor supports trailing MP4 indexes while refusing external media references. */
async function decode(dir: string, program: 'ffprobe' | 'ffmpeg', args: string[], signal: AbortSignal, seek = 0): Promise<string> {
  signal.throwIfAborted()
  // Finder-launched Desktop may lack Homebrew's shell initialization.
  const path = [process.env.PATH, ...(process.platform === 'darwin' ? [
    '/opt/homebrew/opt/ffmpeg-full/bin', '/opt/homebrew/bin', '/usr/local/opt/ffmpeg-full/bin', '/usr/local/bin',
  ] : [])].filter(Boolean).join(delimiter)
  const source = await open(join(dir, 'input'), 'r')
  try {
    return await new Promise<string>((resolve, reject) => {
      const child = spawn(program, [
        '-v', 'error', '-protocol_whitelist', 'fd', '-format_whitelist', 'mov,matroska,mp3,wav,ogg,flac,aac,avi,mpegts,mpeg',
        '-threads', '2', ...(seek > 0 ? ['-ss', String(seek)] : []), '-fd', '3', '-i', 'fd:', ...args,
      ], { cwd: dir, stdio: ['ignore', 'pipe', 'ignore', source.fd], windowsHide: true,
        env: { PATH: path, LANG: 'C' }, timeout: 45_000, killSignal: 'SIGKILL' })
      const stop = () => { child.kill('SIGKILL') }
      signal.addEventListener('abort', stop, { once: true })
      if (signal.aborted) stop()
      let output = ''
      let unavailable = false
      child.on('error', () => { unavailable = true })
      child.stdout?.on('data', chunk => {
        output += String(chunk)
        if (output.length > 65536) stop()
      })
      child.once('close', code => {
        signal.removeEventListener('abort', stop)
        if (signal.aborted) reject(signal.reason)
        else if (unavailable) reject(new Error(`Install FFmpeg with ffprobe and fd protocol support. Cannot run ${program}.`))
        else if (code !== 0) reject(new Error(`${program} failed. Check FFmpeg fd support and use a shorter supported media clip.`))
        else resolve(output)
      })
    })
  } finally { await source.close() }
}

export type Metadata = {
  duration: number
  width: number
  height: number
  has_video: boolean
  has_audio: boolean
  fps: number | null
  bytes: number
}
export type Resolution = number | { width: number; height: number }
export type View = {
  start?: number; end?: number; fps?: number; resolution?: Resolution
  modalities?: readonly string[]; cursor?: string
}
export type Window = {
  start: number; end: number; fps: number; resolution: Resolution
  frames: boolean; audio: boolean; next_cursor?: string
}

async function withInput<T>(bytes: Buffer, signal: AbortSignal, action: (dir: string) => Promise<T>) {
  signal.throwIfAborted()
  if (!bytes.length || bytes.length > MEDIA_LIMIT) throw new Error('Expected a nonempty media file up to 128 MiB.')
  const dir = await mkdtemp(join(tmpdir(), 'dsh-codex-media-'))
  try {
    await writeFile(join(dir, 'input'), bytes, { mode: 0o600, signal })
    return await action(dir)
  } finally { await rm(dir, { recursive: true }) }
}

export async function inspectMedia(bytes: Buffer, signal: AbortSignal): Promise<Metadata> {
  return withInput(bytes, signal, async dir => {
    type Stream = { codec_type: string; width?: number; height?: number; avg_frame_rate?: string; disposition?: { attached_pic?: number } }
    const info: { format?: { duration?: string }; streams: Stream[] } = JSON.parse(await decode(dir, 'ffprobe', [
      '-show_entries', 'format=duration:stream=codec_type,width,height,avg_frame_rate:stream_disposition=attached_pic', '-of', 'json',
    ], signal))
    const duration = Number(info.format?.duration)
    const video = info.streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic)
    const audio = info.streams.some(s => s.codec_type === 'audio')
    if (!Number.isFinite(duration) || duration <= 0 || (!audio && !video)) throw new Error('No usable recording with a known duration.')
    const [n, d] = (video?.avg_frame_rate ?? '').split('/').map(Number)
    return { duration, width: video?.width ?? 0, height: video?.height ?? 0, has_video: !!video,
      has_audio: audio, fps: n && d ? n / d : null, bytes: bytes.length }
  })
}

function scale(resolution: Resolution): string {
  const valid = (v: number) => Number.isInteger(v) && v >= 1 && v <= 4096
  if (typeof resolution === 'number' && valid(resolution)) {
    const ratio = 'min(min(1,' + resolution + '/min(iw,ih)),4096/max(iw,ih))'
    return "scale=w='max(1,round(iw*" + ratio + "))':h='max(1,round(ih*" + ratio + "))'"
  }
  if (typeof resolution === 'object' && resolution && valid(resolution.width) && valid(resolution.height)) {
    return 'scale=' + resolution.width + ':' + resolution.height
  }
  throw new Error('Use a short side or integer width and height between 1 and 4096.')
}

/** Bind each continuation to the immutable source and the complete sampling plan. */
export function planWindow(source: string, info: Metadata, view: View): Window {
  const start = view.start ?? 0
  const end = Math.min(view.end ?? info.duration, info.duration)
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) throw new Error('Empty or invalid media interval.')
  const modes = view.modalities ?? (info.has_video ? ['frames', 'audio'] : ['audio'])
  if (modes.some(m => m !== 'frames' && m !== 'audio') || new Set(modes).size !== modes.length) throw new Error('Invalid modalities.')
  const frames = modes.includes('frames')
  const audio = modes.includes('audio') && info.has_audio
  if (frames && !info.has_video) throw new Error('No video stream. Request audio alone.')
  if (modes.length && !frames && !audio) throw new Error('No audio track.')
  const resolution = view.resolution ?? 512
  const filter = scale(resolution)
  const fps = view.fps ?? Math.min(4, FRAME_COUNT / Math.min(PAGE_SECONDS, end - start))
  if (!Number.isFinite(fps) || fps <= 0 || fps > 60) throw new Error('Frame rate must be positive and at most 60 fps.')
  const page = Math.min(PAGE_SECONDS, frames ? FRAME_COUNT / fps : Infinity)
  const fingerprint = createHash('sha256').update(JSON.stringify([source, start, end, modes, fps, filter])).digest('hex').slice(0,24)
  const cursor = (i: number) => fingerprint + '.' + i
  const index = view.cursor === undefined ? 0 : Number(view.cursor.split('.')[1])
  if (!Number.isSafeInteger(index) || index < 0 || (view.cursor !== undefined && view.cursor !== cursor(index))) {
    throw new Error('Cursor does not match the source and sampling options.')
  }
  const from = start + page * index
  const to = Math.min(end, start + page * (index + 1))
  if (from >= end) throw new Error('Cursor outside media.')
  return { start: from, end: to, resolution, fps, frames, audio,
    ...(to + 1e-7 < end && modes.length ? { next_cursor: cursor(index + 1) } : {}) }
}

export async function renderWindow(bytes: Buffer, window: Window, signal: AbortSignal): Promise<PreparedMedia> {
  return withInput(bytes, signal, async dir => {
    const { start, end, frames, audio, fps, resolution } = window
    const span = end - start
    const parts: MediaPart[] = []
    let summary = 'Window ' + start.toFixed(3) + '–' + end.toFixed(3) + ' s.'
    if (frames) {
      const count = Math.max(1, Math.min(FRAME_COUNT, Math.ceil(span * fps - 1e-7)))
      const vf = ['trim=duration=' + span, 'setpts=PTS-STARTPTS',
        ...(count === 1 ? [] : ['fps=' + fps + ':start_time=0:round=up']), scale(resolution) + ':out_range=full', 'format=yuvj420p'].join(',')
      await decode(dir, 'ffmpeg', ['-map', '0:V:0', '-vf', vf, '-frames:v', String(count), '-q:v', '4', 'frame-%02d.jpg'], signal, start)
      const files = (await readdir(dir)).filter(file => /^frame-\d+\.jpg$/.test(file)).sort()
      if (!files.length && !audio) throw new Error('No frames decoded. Choose a longer interval.')
      let size = 0
      for (const [i, file] of files.entries()) {
        const data = await readFile(join(dir, file), { signal })
        size += data.length
        if (size > 16 * 1024 * 1024) throw new Error('Reduce the frame resolution or select fewer frames.')
        parts.push({ text: 'Sample near ' + (start + i / fps).toFixed(3) + ' s' },
          { mime: 'image/jpeg', data })
      }
      summary += ' ' + files.length + ' sampled frames. Events between samples may be missed.'
    }
    if (audio) {
      await decode(dir, 'ffmpeg', ['-t', String(span), '-map', '0:a:0', '-ar', '24000', '-ac', '1', '-c:a', 'libopus', '-b:a', '64k', 'audio.ogg'], signal, start)
      const data = await readFile(join(dir, 'audio.ogg'), { signal })
      if ((!data.length && !parts.length) || data.length > PAGE_BYTES) throw new Error('Select a shorter nonempty audio interval.')
      if (data.length) parts.push({ mime: 'audio/ogg', data })
      summary += data.length ? ' Native audio included.' : ' No audio in this interval.'
    }
    return { summary, parts }
  })
}
