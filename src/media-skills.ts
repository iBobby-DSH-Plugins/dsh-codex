import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { SkillRegistration } from '@deepseek-ai/dsh-skill'
import { createScope, type Scope } from '@deepseek-ai/dsh-scope'
import type {} from '@deepseek-ai/dsh-session'
import { isAstraMediaRoute } from './model-catalog.ts'

declare const __PROMPT_SKILL_IMAGEGEN__: string
declare const __PROMPT_MEDIA_UNDERSTANDING__: string
declare const __PROMPT_MEDIA_UNDERSTANDING_AUDIO__: string
declare const __PROMPT_MEDIA_UNDERSTANDING_VIDEO__: string

/** Runtime skills use DSH tool names and signatures, without depending on the Codex CLI.
 * `imagegen` is shared like its tool. The audio and video skills describe tools that only the live
 * GPT-6.3 Astra route offers, so they are filed into each Agent's own scope while that route is
 * current: no other model's catalog lists them, and a `skill` load by name fails. */
export function installMediaSkills(ctx: Context, enabled: () => boolean = () => true, loadCatalog?: () => Promise<void>) {
  const source = { source: 'runtime', provider: 'dsh-codex' } as const
  ctx.skills.register({
    ...source, name: 'imagegen',
    description: 'Generate or edit raster images, reference-based variants and transparent assets with the imagegen tool.',
    content: __PROMPT_SKILL_IMAGEGEN__,
  })
  const media: SkillRegistration[] = (['audio', 'video'] as const).map(kind => {
    const video = kind === 'video'
    return {
      ...source, name: kind + '-understanding',
      description: video ? 'Inspect a video or screen recording, summarize events and align motion with sound on Codex GPT-6.3 Astra.'
        : 'Listen to audio, transcribe speech, identify sound events or analyze timing on Codex GPT-6.3 Astra.',
      content: __PROMPT_MEDIA_UNDERSTANDING__.replace('{{DETAIL}}',
        video ? __PROMPT_MEDIA_UNDERSTANDING_VIDEO__ : __PROMPT_MEDIA_UNDERSTANDING_AUDIO__),
    }
  })

  // The skill tool lists with the Agent as its scope. A scope minted for that Agent under this
  // plugin files the skills into the Agent's own registry layer, so only its catalog offers them.
  // These scopes belong to this plugin rather than the Agent, so their withdrawal is kept here.
  const registered = new Map<Agent, { scope: Scope; undo: () => void }>()
  const withdraw = (agent: Agent) => {
    const entry = registered.get(agent)
    if (entry === undefined) return
    registered.delete(agent)
    entry.undo()
    void entry.scope.dispose()
  }
  const publish = (agent: Agent) => {
    if (enabled() && isAstraMediaRoute(agent.model.current())) {
      if (registered.has(agent)) return
      const scope = createScope(ctx, agent)
      const disposers = media.map(skill => scope.ctx.skills.register(skill))
      registered.set(agent, { scope, undo: () => { for (const dispose of disposers) dispose() } })
    } else withdraw(agent)
  }
  // A cold headless session has no model picker: the catalog must be ready before the first decision.
  ctx.on('agent/created', async ({ agent, signal }) => {
    if (isAstraMediaRoute(agent.model.current()) && !enabled()) {
      await loadCatalog?.()
      signal?.throwIfAborted()
    }
    publish(agent)
  })
  ctx.on('session/event', (session, event) => {
    if (event.type !== 'model/selection' && event.type !== 'turn/start' && event.type !== 'step/end') return
    const agent = ctx.agents.get(session.id)
    if (agent?.session === session) publish(agent)
  })
  ctx.on('agent/disposed', ({ agent }) => { withdraw(agent) })
  ctx.effect(() => () => { for (const agent of [...registered.keys()]) withdraw(agent) }, 'dsh-codex: media skill visibility')
  const refresh = () => { for (const agent of ctx.agents.list()) publish(agent) }
  refresh()
  return refresh
}
