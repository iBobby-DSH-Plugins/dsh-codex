/** Prepare Codex input parts from bounded bytes. Never give a decoder a user-supplied path or URL. */
import { spawn } from 'node:child_process'
import { mkdtemp, open, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

export const MEDIA_LIMIT = 128 * 1024 * 1024
const AUDIO_LIMIT = 50 * 1024 * 1024
const FRAME_COUNT = 12
const MAX_AUDIO_SECONDS = 20 * 60
type Part = { type: 'input_text'; text: string }
  | { type: 'input_audio'; audio_url: string }
  | { type: 'input_image'; image_url: string; detail: 'auto' }
export interface PreparedMedia {
  summary: string
  parts: Part[]
}

function audioPart(bytes: Buffer, mime: string): Part {
  return { type: 'input_audio', audio_url: `data:audio/${mime};base64,${bytes.toString('base64')}` }
}

/** Let the native decoder handle supported audio without requiring local utilities. */
function audioFormat(data: Buffer, name: string): string | undefined {
  const header = data.toString('latin1', 0, 12)
  if (header.startsWith('RIFF') && header.endsWith('WAVE')) return 'wav'
  if (header.startsWith('OggS')) return 'ogg'
  if (/\.mp3$/i.test(name) && (header.startsWith('ID3') || (data[0] === 255 && (data[1]! & 0xe0) === 0xe0))) return 'mpeg'
  if (/\.m4a$/i.test(name) && header.slice(4, 8) === 'ftyp') return 'mp4'
  if (/\.webm$/i.test(name) && data.subarray(0, 4).toString('hex') === '1a45dfa3') return 'webm'
  return undefined
}

/** An inherited seekable descriptor supports trailing MP4 indexes while refusing external media references. */
async function decode(dir: string, program: 'ffprobe' | 'ffmpeg', args: string[], signal: AbortSignal): Promise<string> {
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
        '-threads', '2', '-fd', '3', '-i', 'fd:', ...args,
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

export async function prepareMedia(bytes: Buffer, name: string, kind: 'audio' | 'video', signal: AbortSignal,
  start = 0, duration?: number, includeAudio = true): Promise<PreparedMedia> {
  signal.throwIfAborted()
  if (bytes.length === 0 || bytes.length > MEDIA_LIMIT) throw new Error('Expected a nonempty media file up to 128 MiB.')
  if (!Number.isFinite(start) || start < 0 || (duration !== undefined && (!Number.isFinite(duration) || duration <= 0))) {
    throw new Error('Use a nonnegative start and a positive duration in seconds.')
  }
  const format = audioFormat(bytes, name)
  if (kind === 'audio' && format && !start && duration === undefined && bytes.length <= AUDIO_LIMIT) {
    return { summary: 'Native audio input.', parts: [audioPart(bytes, format)] }
  }
  const dir = await mkdtemp(join(tmpdir(), 'dsh-codex-media-'))
  try {
    await writeFile(join(dir, 'input'), bytes, { mode: 0o600, signal })
    const metadata: { format?: { duration?: string }; streams?: { codec_type: string }[] } = JSON.parse(
      await decode(dir, 'ffprobe', ['-show_entries', 'format=duration:stream=codec_type', '-of', 'json'], signal))
    const length = Number(metadata.format?.duration)
    const span = Math.min(length - start, duration ?? length)
    if (!Number.isFinite(span) || span <= 0) throw new Error('Unknown duration or start outside media.')
    const hasAudio = metadata.streams?.some(stream => stream.codec_type === 'audio')
    const hasVideo = metadata.streams?.some(stream => stream.codec_type === 'video')
    if (kind === 'video' ? !hasVideo : !hasAudio) throw new Error(`No ${kind} stream found.`)
    const parts: Part[] = []
    if (hasAudio && (kind === 'audio' || includeAudio) && span > MAX_AUDIO_SECONDS) {
      throw new Error('Choose an audio window of at most 1200 seconds or omit the soundtrack.')
    }
    const range = ['-ss', String(start), '-t', String(span)]
    let summary = `Window ${start.toFixed(3)}–${(start + span).toFixed(3)} s of ${length.toFixed(3)} s.`
    if (kind === 'video') {
      const count = Math.min(FRAME_COUNT, Math.max(1, Math.ceil(span * 4)))
      const interval = span / count
      // Trim before sampling so the chosen timestamps stay relative to the requested window.
      const vf = `trim=start=${start}:duration=${span},setpts=PTS-STARTPTS,fps=${count / span}:start_time=0:round=up,scale=w='min(iw,1024)':h='min(ih,1024)':force_original_aspect_ratio=decrease`
      await decode(dir, 'ffmpeg', ['-map', '0:V:0', '-vf', vf, '-frames:v', String(count), '-q:v', '4', 'frame-%02d.jpg'], signal)
      const frames = (await readdir(dir)).filter(file => /^frame-\d+\.jpg$/.test(file)).sort()
      if (!frames.length) throw new Error('No frames could be decoded in that interval.')
      for (const [i, file] of frames.entries()) {
        const data = await readFile(join(dir, file), { signal })
        parts.push({ type: 'input_text', text: `Sample near ${(start + i * interval).toFixed(3)} s` },
          { type: 'input_image', image_url: 'data:image/jpeg;base64,' + data.toString('base64'), detail: 'auto' })
      }
      summary += ` ${frames.length} sampled frames. Events between samples may be missed.`
    }
    if (hasAudio && (kind === 'audio' || includeAudio)) {
      await decode(dir, 'ffmpeg', [...range, '-map', '0:a:0', '-ar', '24000', '-ac', '1', '-c:a', 'libopus', '-b:a', '64k', 'audio.ogg'], signal)
      const audio = await readFile(join(dir, 'audio.ogg'), { signal })
      if (!audio.length || audio.length > AUDIO_LIMIT) throw new Error('Select a shorter nonempty audio interval.')
      parts.push(audioPart(audio, 'ogg'))
      summary += ' Native audio included.'
    } else summary += hasAudio ? ' Soundtrack omitted.' : ' No audio track.'
    return { summary, parts }
  } finally {
    await rm(dir, { recursive: true })
  }
}
