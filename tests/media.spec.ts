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
import { prepareMedia } from '../src/media-input.ts'
import { installMediaSkills } from '../src/media-skills.ts'

it('loads all three packaged media skills and removes them on dispose', async () => {
  const ctx = new Context()
  try {
    await ctx.plugin(SkillRegistry)
    const scope = await ctx.plugin(Object.assign(installMediaSkills, { inject: ['skills'] }))
    const skills = await ctx.skills.list()
    expect(skills.map(s => s.name).sort()).toEqual(['audio-understanding', 'imagegen', 'video-understanding'])
    for (const skill of skills) {
      const definition = await ctx.skills.get(skill.name)
      expect(definition?.provider).toBe('dsh-codex')
      expect(definition?.content).toContain(skill.name.replaceAll('-', '_'))
      expect(definition?.invocation).toEqual({ modelInvocable: true, userInvocable: true })
    }
    await scope.dispose()
    expect(await ctx.skills.list()).toEqual([])
  } finally { await ctx.fiber.dispose() }
})

it('uses native audio bytes, refuses invalid windows and respects cancellation', async () => {
  const signal = new AbortController().signal
  const wav = Buffer.from('RIFF0000WAVEsynthetic')
  expect((await prepareMedia(wav, 'speech.wav', 'audio', signal)).parts)
    .toEqual([{ type: 'input_audio', audio_url: 'data:audio/wav;base64,' + wav.toString('base64') }])
  await expect(prepareMedia(wav, 'speech.wav', 'audio', signal, -1)).rejects.toThrow('nonnegative')
  await expect(prepareMedia(wav, 'speech.wav', 'audio', signal, 0, 0)).rejects.toThrow('positive')
  await expect(prepareMedia(wav, 'speech.wav', 'audio', AbortSignal.abort())).rejects.toThrow()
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
    const media = await prepareMedia(source, 'clip.mkv', 'video', signal, 1, 2)
    expect(media.summary).toContain('1.000–3.000')
    expect(media.parts.filter(p => p.type === 'input_image')).toHaveLength(8)
    expect(media.parts.at(-1)).toMatchObject({ type: 'input_audio', audio_url: expect.stringMatching(/^data:audio\/ogg;base64,/) })
    const muted = await prepareMedia(source, 'clip.mkv', 'video', signal, 0, 1, false)
    expect(muted.summary).toContain('omitted')
    expect(muted.parts.some(p => p.type === 'input_audio')).toBe(false)
    expect((await prepareMedia(clip(false), 'silent.mkv', 'video', signal)).summary).toContain('No audio track')
    await expect(prepareMedia(source, 'clip.mkv', 'video', signal, 5)).rejects.toThrow('outside media')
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
    let ready = true
    const refresh = installMedia(ctx, () => ready)
    const session = await createLiveSession(ctx, { id: brandString<SessionId>(crypto.randomUUID()) })
    const route = { provider: 'openai-codex', model: 'gpt-6.3-astra' }
    const subject = { id: session.id, session, status: 'idle', model: { current: () => route } }
    const agent = Object.assign(subject, { ctx: createScope(ctx, subject).ctx }) as unknown as Agent
    ctx.effect(() => ctx.agents.enter(agent))
    await ctx.agents.announce(agent, 'startup')
    const names = async () => (await ToolStep.capture(ctx.tools, agent)).declarations.map(tool => tool.name)
    expect(await names()).toEqual(['audio_understanding', 'video_understanding'])
    route.provider = 'other'
    session.append('model/selection', { ...route })
    expect(await names()).toEqual([])
    route.provider = 'openai-codex'
    session.append('model/selection', { ...route })
    expect(await names()).toHaveLength(2)
    ready = false
    refresh()
    expect(await names()).toEqual([])
  } finally { await ctx.fiber.dispose() }
})
