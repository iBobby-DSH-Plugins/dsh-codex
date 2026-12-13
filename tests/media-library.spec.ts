import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import LocalAttachmentStore from '@deepseek-ai/dsh-attachment-local'
import { expect, it, onTestFinished, vi } from 'vitest'
import { MediaLibrary } from '../src/media-library.ts'
import { ASTRA_MEDIA_MODEL } from '../src/model-catalog.ts'
import { originalAudio } from '../src/media-input.ts'

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'media-session-'))
  const ctx = new Context()
  onTestFinished(async () => {
    await ctx.fiber.dispose()
    await rm(home, { recursive: true })
  })
  await ctx.plugin(LocalAttachmentStore, { dshHome: home })
  const library = new MediaLibrary(() => ctx.attachments, home)
  const signal = new AbortController().signal
  const page = (id: string, seconds = 1) => library.savePage('owner', id, {
    summary: 'test', parts: [{ mime: 'audio/ogg', data: Buffer.from(id) }],
  }, signal, seconds)
  return { home, ctx, library, signal, page }
}

it('binds sources to a session and refuses path traversal and changed call IDs', async () => {
  const { ctx, library, page, signal } = await fixture()
  const file = await ctx.attachments.saveFile({ name: 'clip.wav', data: Buffer.from('example') })
  const meta = { fps: null, width: 0, height: 0, duration: 1, has_video: false, has_audio: true, bytes: 7 }
  const ref = await library.saveSource('owner', file, meta, signal)
  expect(await library.source('owner', ref, signal)).toEqual({ file, metadata: meta })
  await expect(library.source('other', ref, signal)).rejects.toThrow('unavailable')
  await expect(library.source('owner', '../' + ref, signal)).rejects.toThrow('Invalid')
  const marker = await page('right')
  const wrong = { input: [{ type: 'function_call_output', call_id: 'wrong', output: marker }] }
  expect(JSON.stringify(await library.expand(wrong, ASTRA_MEDIA_MODEL, 'owner'))).not.toContain('input_audio')
  expect(await library.expand(wrong, 'other', 'owner')).toBe(wrong)
  expect(await library.expand(wrong, ASTRA_MEDIA_MODEL)).toBe(wrong)
  await expect(library.expand(wrong, ASTRA_MEDIA_MODEL, 'owner', AbortSignal.abort())).rejects.toThrow()
})

it('reuses cached samples, limits audio replay and preserves text if a stored file goes missing', async () => {
  const { library, ctx, page, home } = await fixture()
  const read = vi.spyOn(ctx.attachments, 'readFileStream')
  const input = await Promise.all(['first', 'second', 'third'].map(async call_id => ({
    type: 'function_call_output', call_id, output: 'window ' + await page(call_id, 600),
  })))
  const first = await library.expand({ input }, ASTRA_MEDIA_MODEL, 'owner')
  expect(JSON.stringify(first).match(/input_audio/g)).toHaveLength(2)
  expect(JSON.stringify(first)).toContain('Media omitted')
  expect(await library.expand({ input }, ASTRA_MEDIA_MODEL, 'owner')).toEqual(first)
  expect(read).toHaveBeenCalledTimes(2)
  expect(typeof input[0]?.output).toBe('string')
  const unavailable = new MediaLibrary(() => undefined, home)
  const missing = JSON.stringify(await unavailable.expand({ input }, ASTRA_MEDIA_MODEL, 'owner'))
  expect(missing).toContain('Media unavailable')
  expect(missing).toContain('window')
  expect(missing).not.toContain('input_audio')
})

it('recognizes native audio without accepting a renamed movie as a WAV', () => {
  expect(originalAudio(Buffer.from('RIFF0000WAVE'), 'audio.wav')).toBe('audio/wav')
  expect(originalAudio(Buffer.from('0000ftypmp42'), 'video.wav')).toBeUndefined()
})
