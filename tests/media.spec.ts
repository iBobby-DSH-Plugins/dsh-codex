import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { MemorySessionDataService, createLiveSession } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { createScope } from '@deepseek-ai/dsh-scope'
import { ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { installMedia } from '../src/media.ts'
import { Context } from '@deepseek-ai/cordis'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import { expect, it } from 'vitest'
import { inspectMedia, planWindow, renderWindow } from '../src/media-input.ts'
import { installMediaSkills } from '../src/media-skills.ts'
import { compiledPrompt } from './prompt-fixtures.ts'

/** The services `installMediaSkills` runs with: the skill registry plus the agent registry it follows. */
async function skillHost() {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(MemorySessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(SkillRegistry)
  return ctx
}

it('shares imagegen globally and keeps the audio and video skills out of the global catalog', async () => {
  const ctx = await skillHost()
  try {
    const scope = await ctx.plugin(Object.assign((c: Context) => { installMediaSkills(c) }, { inject: ['skills', 'agents'] }))
    expect((await ctx.skills.list()).map(skill => skill.name)).toEqual(['imagegen'])
    const imagegen = await ctx.skills.get('imagegen')
    expect(imagegen?.provider).toBe('dsh-codex')
    expect(imagegen?.content).toBe(compiledPrompt('__PROMPT_SKILL_IMAGEGEN__'))
    expect(imagegen?.invocation).toEqual({ modelInvocable: true, userInvocable: true })
    expect(await ctx.skills.get('audio-understanding')).toBeUndefined()
    expect(await ctx.skills.get('video-understanding')).toBeUndefined()
    await scope.dispose()
    expect(await ctx.skills.list()).toEqual([])
  } finally { await ctx.fiber.dispose() }
})

it('offers the audio and video skills only while the agent is on the live Astra route', async () => {
  const ctx = await skillHost()
  try {
    let ready = false
    let loads = 0
    let refresh!: () => void
    const scope = await ctx.plugin(Object.assign((c: Context) => {
      refresh = installMediaSkills(c, () => ready, async () => { await Promise.resolve(); loads++; ready = true })
    }, { inject: ['skills', 'agents'] }))
    const session = await createLiveSession(ctx, { id: brandString<SessionId>(crypto.randomUUID()) })
    const route = { provider: 'openai-codex', model: 'gpt-6.3-astra' }
    const subject = { id: session.id, session, status: 'idle', model: { current: () => route } }
    const agent = Object.assign(subject, { ctx: createScope(ctx, subject).ctx }) as unknown as Agent
    ctx.effect(() => ctx.agents.enter(agent))
    await ctx.agents.announce(agent, 'startup')
    // The skill tool lists with the agent as its scope; the global view is what other models' catalogs never see.
    const catalog = async (scope?: object): Promise<string[]> =>
      (await ctx.skills.list(scope === undefined ? {} : { scope })).map(skill => skill.name)
    expect(loads).toBe(1)
    expect(await catalog()).toEqual(['imagegen'])
    expect(await catalog(agent)).toEqual(['audio-understanding', 'imagegen', 'video-understanding'])
    for (const name of ['audio-understanding', 'video-understanding']) {
      const skill = await ctx.skills.get(name, { scope: agent })
      expect(skill?.provider).toBe('dsh-codex')
      const common = compiledPrompt('__PROMPT_MEDIA_UNDERSTANDING__')
      const detail = compiledPrompt(name === 'video-understanding'
        ? '__PROMPT_MEDIA_UNDERSTANDING_VIDEO__' : '__PROMPT_MEDIA_UNDERSTANDING_AUDIO__')
      expect(skill?.content).toBe(common.replace('{{DETAIL}}', detail))
      expect(skill?.invocation).toEqual({ modelInvocable: true, userInvocable: true })
    }
    for (const other of [{ provider: 'other', model: route.model }, { provider: route.provider, model: 'gpt-6.3-sol' }]) {
      Object.assign(route, other)
      session.append('model/selection', { ...route })
      expect(await catalog(agent)).toEqual(['imagegen'])
      expect(await ctx.skills.get('audio-understanding', { scope: agent })).toBeUndefined()
      expect(await ctx.skills.get('video-understanding', { scope: agent })).toBeUndefined()
    }
    Object.assign(route, { provider: 'openai-codex', model: 'gpt-6.3-astra' })
    session.append('model/selection', { ...route })
    expect(await catalog(agent)).toHaveLength(3)
    ready = false
    refresh()
    expect(await catalog(agent)).toEqual(['imagegen'])
    ready = true
    refresh()
    expect(await catalog(agent)).toHaveLength(3)
    // Unloading the plugin retires every per-agent registration it made.
    await scope.dispose()
    expect(await catalog(agent)).toEqual([])
  } finally { await ctx.fiber.dispose() }
})

it('binds pagination to the recording and options and rejects invalid sampling', () => {
  const info = { duration: 1300, width: 120, height: 64, fps: 5, bytes: 32, has_audio: true, has_video: true }
  const first = planWindow('a', info, { start: 1, end: 12, fps: 3 })
  expect(first).toMatchObject({ start: 1, end: 5 })
  const options = { start: 1, end: 12, fps: 3, cursor: first.next_cursor! }
  expect(planWindow('a', info, options)).toMatchObject({ start: 5, end: 9 })
  expect(() => planWindow('b', info, options)).toThrow('Cursor')
  expect(() => planWindow('a', info, { ...options, fps: 4 })).toThrow('Cursor')
  expect(() => planWindow('a', info, { resolution: 8192 })).toThrow()
  expect(() => planWindow('a', info, { fps: 0 })).toThrow()
  expect(() => planWindow('a', info, { start: -1 })).toThrow()
  expect(() => planWindow('a', info, { start: 1, end: 1 })).toThrow()
  expect(planWindow('a', info, { modalities: ['audio'] }).end).toBe(600)
})

const ffmpeg = spawnSync('ffmpeg', ['-protocols'], { encoding: 'utf8' })
it.skipIf(!ffmpeg.stdout?.includes('  fd') || spawnSync('ffprobe', ['-version']).status !== 0)(
  'samples bounded video windows, distinguishes omitted and missing tracks and never sends video bytes', async () => {
    const signal = new AbortController().signal
    const clip = (audio: boolean) => {
      const dir = mkdtempSync(join(tmpdir(), 'codex-video-test-'))
      try {
        const target = join(dir, 'clip.mkv')
        const result = spawnSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=64x64:d=4',
          ...(audio ? ['-f', 'lavfi', '-i', 'anullsrc=d=4', '-c:a', 'pcm_s16le'] : []), '-c:v', 'mpeg4', target])
        expect(result.status).toBe(0)
        return readFileSync(target)
      } finally { rmSync(dir, { recursive: true }) }
    }
    const source = clip(true)
    const meta = await inspectMedia(source, signal)
    expect(meta).toMatchObject({ duration: 4, width: 64, height: 64, has_audio: true, has_video: true })
    const media = await renderWindow(source, planWindow('s', meta, { start: 1, end: 3 }), signal)
    expect(media.summary).toContain('1.000–3.000')
    expect(media.parts.filter(p => 'mime' in p && p.mime === 'image/jpeg')).toHaveLength(8)
    expect(media.parts.at(-1)).toMatchObject({ mime: 'audio/ogg', data: expect.any(Buffer) })
    const single = await renderWindow(source, planWindow('s', meta, {
      start: 1, end: 1.1, modalities: ['frames'], resolution: { width: 48, height: 36 },
    }), signal)
    expect(single.parts.map(p => 'mime' in p ? p.mime : 'text')).toEqual(['text', 'image/jpeg'])
    const frame = single.parts[1]!
    if (!('mime' in frame)) throw new Error('No frame')
    const dimensions = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', '-i', 'pipe:0'],
      { input: frame.data })
    expect(dimensions.stdout.toString().trim()).toBe('48,36')
    const silent = await inspectMedia(clip(false), signal)
    expect(silent.has_audio).toBe(false)
    expect(() => planWindow('s', silent, { modalities: ['audio'] })).toThrow('No audio')
    await expect(inspectMedia(source, AbortSignal.abort())).rejects.toThrow()
  })

it('limits media tools to live capable Codex routes, including model and account changes', async () => {
  const ctx = new Context()
  try {
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(ToolRuntime)
    await ctx.plugin(NativeToolRegistry)
    await ctx.plugin(SessionStore)
    await ctx.plugin(MemorySessionDataService)
    await ctx.plugin(SessionProjectionRegistry)
    await ctx.plugin(AgentRegistry)
    let ready = false
    let loads = 0
    const refresh = installMedia(ctx, () => ready, undefined, async () => {
      await Promise.resolve()
      loads++
      ready = true
    })
    const session = await createLiveSession(ctx, { id: brandString<SessionId>(crypto.randomUUID()) })
    const route = { provider: 'openai-codex', model: 'gpt-6.3-astra' }
    const subject = { id: session.id, session, status: 'idle', model: { current: () => route } }
    const agent = Object.assign(subject, { ctx: createScope(ctx, subject).ctx }) as unknown as Agent
    ctx.effect(() => ctx.agents.enter(agent))
    await ctx.agents.announce(agent, 'startup')
    const names = async () => (await ToolStep.capture(ctx.tools, agent)).declarations.map(tool => tool.name)
    expect(loads).toBe(1)
    expect(await names()).toEqual(['get_metadata', 'video_view', 'audio_understanding'])
    expect((await ToolStep.capture(ctx.tools, agent)).declarations.map(tool => [tool.name, tool.description])).toEqual([
      ['get_metadata', compiledPrompt('__PROMPT_MEDIA_GET_METADATA__')],
      ['video_view', compiledPrompt('__PROMPT_MEDIA_VIDEO_VIEW__')],
      ['audio_understanding', compiledPrompt('__PROMPT_MEDIA_AUDIO_UNDERSTANDING__')],
    ])
    route.provider = 'other'
    session.append('model/selection', { ...route })
    expect(await names()).toEqual([])
    route.provider = 'openai-codex'
    session.append('model/selection', { ...route })
    expect(await names()).toHaveLength(3)
    ready = false
    refresh()
    expect(await names()).toEqual([])
  } finally { await ctx.fiber.dispose() }
})

it('handles different track durations and a late high-detail window in a long recording', async () => {
  if (!ffmpeg.stdout?.includes('  fd') || spawnSync('ffprobe', ['-version']).status !== 0) return
  const dir = mkdtempSync(join(tmpdir(), 'codex-timeline-'))
  try {
    const target = join(dir, 'timeline.mp4')
    const encode = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=48x32:r=1:d=601',
      '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono:d=603', '-c:v', 'mpeg4', '-c:a', 'aac', target])
    expect(encode.status).toBe(0)
    const bytes = readFileSync(target)
    const signal = new AbortController().signal
    const info = await inspectMedia(bytes, signal)
    const first = planWindow('long', info, {})
    expect(first.end).toBe(600)
    const next = planWindow('long', info, { cursor: first.next_cursor! })
    expect(next.start).toBe(600)
    const page = await renderWindow(bytes, next, signal)
    expect(page.parts[0]).toEqual({ text: 'Sample near 600.000 s' })
    expect(page.parts.at(-1)).toMatchObject({ mime: 'audio/ogg' })
    const tail = await renderWindow(bytes, planWindow('long', info, { start: 602 }), signal)
    expect(tail.parts).toHaveLength(1)
    expect(tail.parts[0]).toMatchObject({ mime: 'audio/ogg' })
  } finally { rmSync(dir, { recursive: true }) }
})
