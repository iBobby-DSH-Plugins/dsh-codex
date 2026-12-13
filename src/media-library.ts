/** Session-local references. Binary data belongs to DSH's immutable attachment store. */
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AttachmentStore, FileAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { MEDIA_LIMIT, PAGE_BYTES as LIMIT, type Metadata, type PreparedMedia } from './media-input.ts'
import { ASTRA_MEDIA_MODEL } from './model-catalog.ts'

type Source = { file: FileAttachmentRef; metadata: Metadata }
type StoredPart = { text: string } | { mime: string; file: FileAttachmentRef }
type Page = { call: string; parts: StoredPart[]; audioSeconds: number }
type Payload = Record<string, unknown>
const PAGE = /dshmedia_[a-f0-9]{32}/g
const digest = (id: string) => createHash('sha256').update(id).digest('hex')
const wireId = (call: string) => call.split('|')[0]!.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64).replace(/_+$/, '')

export class MediaLibrary {
  private readonly cache = new Map<string, Buffer>()
  private size = 0
  constructor(private readonly store: () => AttachmentStore | undefined, private readonly home = resolveDshHome()) {}

  private directory(session: string) {
    if (!session) throw new Error('A media reference requires a session.')
    return join(this.home, 'plugin', 'data', 'dsh-codex', 'media', digest(session))
  }

  private async put(session: string, prefix: string, record: Source | Page, signal: AbortSignal) {
    const id = prefix + randomBytes(16).toString('hex')
    const dir = this.directory(session)
    await mkdir(dir, { recursive: true, mode: 0o700 })
    await writeFile(join(dir, id), JSON.stringify(record), { signal, flag: 'wx', mode: 0o600 })
    return id
  }

  async source(session: string, id: string, signal: AbortSignal): Promise<Source> {
    if (!/^dshsource_[a-f0-9]{32}$/.test(id)) throw new Error('Invalid source_ref.')
    try { return JSON.parse(await readFile(join(this.directory(session), id), { signal, encoding: 'utf8' })) }
    catch { signal.throwIfAborted(); throw new Error('Source unavailable in this session. Use get_metadata again.') }
  }

  saveSource(session: string, file: FileAttachmentRef, metadata: Metadata, signal: AbortSignal) {
    return this.put(session, 'dshsource_', { file, metadata }, signal)
  }

  async read(file: FileAttachmentRef, signal: AbortSignal, cache = false) {
    signal.throwIfAborted()
    const store = this.store()
    if (!store || !Number.isSafeInteger(file.bytes) || file.bytes <= 0 || file.bytes > MEDIA_LIMIT) throw new Error('Missing or oversized attachment.')
    const key = String(file.attachmentId)
    const cached = cache && this.cache.get(key)
    if (cached && cached.length === file.bytes) {
      this.cache.delete(key)
      this.cache.set(key, cached)
      return cached
    }
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const chunk of store.readFileStream(file, signal)) {
      size += chunk.length
      if (size > file.bytes) throw new Error('Attachment size mismatch.')
      chunks.push(chunk)
    }
    if (size !== file.bytes) throw new Error('Incomplete attachment.')
    const data = Buffer.concat(chunks)
    if (cache && size <= LIMIT && !this.cache.has(key)) {
      while (size + this.size > LIMIT) {
        const first = this.cache.keys().next().value!
        this.size -= this.cache.get(first)!.length
        this.cache.delete(first)
      }
      this.cache.set(key, data)
      this.size += size
    }
    return data
  }

  async savePage(session: string, call: string, media: PreparedMedia, signal: AbortSignal, audioSeconds = 0) {
    const store = this.store()
    if (!store || !wireId(call)) throw new Error('Missing attachment service or tool call.')
    const parts: StoredPart[] = []
    let bytes = 0
    for (const part of media.parts) {
      signal.throwIfAborted()
      if ('text' in part) { parts.push(part); continue }
      const { data, mime } = part
      bytes += data.length
      if (bytes > LIMIT) throw new Error('Media page too large. Reduce resolution or duration.')
      const file = await store.saveFile({ data, name: 'sample.' + mime.split('/')[1] })
      parts.push({ mime, file })
    }
    return this.put(session, 'dshmedia_', { call: wireId(call), parts, audioSeconds }, signal)
  }

  /** Expand only authentic tool outputs at the transport boundary. Never write bytes into the transcript. */
  async expand(payload: Payload, model: string, session?: string, signal = new AbortController().signal): Promise<Payload> {
    if (!session || model !== ASTRA_MEDIA_MODEL || !Array.isArray(payload.input)) return payload
    const input = [...payload.input]
    let remaining = LIMIT, images = 20, pages = 3, audioSeconds = 1200
    for (const item of input) {
      const blocks = item?.output ?? item?.content
      if (Array.isArray(blocks)) images -= blocks.filter(part => part?.type === 'input_image').length
    }
    const used = new Set<string>()
    for (let i = input.length - 1; i >= 0; i--) {
      const item = input[i]
      if (item?.type !== 'function_call_output' && item?.type !== 'custom_tool_call_output') continue
      const blocks = typeof item.output === 'string' ? [{ type: 'input_text', text: item.output }] : item.output
      if (!Array.isArray(blocks)) continue
      const text = blocks.map(b => b?.type === 'input_text' ? b.text : '').join('\n')
      const ids = text.match(PAGE)
      if (!ids) continue
      const output = [...blocks]
      for (const id of ids.slice(0, 4)) {
        if (used.has(id)) continue
        try {
          const page: Page = JSON.parse(await readFile(join(this.directory(session), id), { signal, encoding: 'utf8' }))
          if (page.call !== item.call_id) continue
          used.add(id)
          const size = page.parts.reduce((n, p) => n + ('file' in p ? p.file.bytes : 0), 0)
          const frames = page.parts.filter(p => 'mime' in p && p.mime === 'image/jpeg').length
          if (!pages || size > remaining || (frames && frames > images) || page.audioSeconds > audioSeconds) {
            output.push({ type: 'input_text', text: 'Media omitted from this request for size. Use the source_ref to revisit this window.' })
            continue
          }
          const parts: Payload[] = []
          for (const part of page.parts) {
            if ('text' in part) { parts.push({ type: 'input_text', text: part.text }); continue }
            const data = await this.read(part.file, signal, true)
            const url = 'data:' + part.mime + ';base64,' + data.toString('base64')
            parts.push(part.mime === 'image/jpeg' ? { type: 'input_image', image_url: url, detail: 'auto' } : { type: 'input_audio', audio_url: url })
          }
          output.push({ type: 'input_text', text: 'Media ' + id }, ...parts)
          remaining -= size
          images -= frames
          audioSeconds -= page.audioSeconds
          pages--
        } catch {
          signal.throwIfAborted()
          output.push({ type: 'input_text', text: 'Media unavailable in this session. Inspect the original recording again.' })
        }
      }
      input[i] = { ...item, output }
    }
    return { ...payload, input }
  }
}
