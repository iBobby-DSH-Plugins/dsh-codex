import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { AgentToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'
import type { Session, SessionSeq } from '@deepseek-ai/dsh-session'
import type { ToolDefinition, ToolExecution } from '@deepseek-ai/dsh-tools'
import { OpenAICodexExternalRefreshError } from './store.ts'

export interface WebRunPolicyOptions {
  readonly enabled: () => boolean
  readonly ready: (signal: AbortSignal) => Promise<boolean>
  readonly createTool: (onRequestError: (execution: ToolExecution) => void) => ToolDefinition
  /** `external` leaves native-tool selection and failure recovery to the host. */
  readonly searchPolicy?: OpenAICodexSearchPolicy
  /** Local, network-free credential check used by the external search policy. */
  readonly localReady?: (signal: AbortSignal) => Promise<boolean>
}

/** Plugin config for Codex search admission ownership. */
export type OpenAICodexSearchPolicy = 'external'

type ToolMode = 'native' | 'codex' | 'fetch-only' | 'external'

/** The registry is consulted before agent/pre-step. Publish only at Agent boundaries. */
export function installWebRunPolicy(ctx: Context, options: WebRunPolicyOptions): () => Promise<void> {
  const registry = new AgentToolRegistry()
  const lifetime = new AbortController()
  const states = new Map<Agent, { ready: boolean; revision: number; mode: ToolMode; release?: () => void }>()
  const failedTurns = new WeakMap<Session, SessionSeq>()
  const requests = new WeakMap<ToolExecution, SessionSeq>()
  const currentTurn = (agent: Agent): SessionSeq | null => ctx.agents.turnBoundaryOf(agent.session).openTurnStartSeq
  const failed = (agent: Agent): boolean => failedTurns.get(agent.session) === currentTurn(agent)

  const webRun = options.createTool(execution => {
    const request = requests.get(execution)
    const agent = execution.agent
    if (request !== undefined && agent !== undefined && ctx.agents.get(agent.id) === agent && currentTurn(agent) === request) {
      failedTurns.set(agent.session, request)
    }
  })
  const definition: ToolDefinition = {
    ...webRun,
    async execute(args, execution) {
      const agent = execution.agent
      if (options.searchPolicy === 'external') {
        let ready = false
        try {
          ready = await (options.localReady ?? options.ready)(execution.signal)
        } catch (error) {
          if (execution.signal.aborted) throw error
        }
        if (!ready) throw new OpenAICodexExternalRefreshError()
        const turn = agent === undefined ? null : currentTurn(agent)
        if (turn !== null) requests.set(execution, turn)
        try {
          return await webRun.execute(args, execution)
        } finally {
          requests.delete(execution)
        }
      }
      const state = agent === undefined ? undefined : states.get(agent)
      if (!agent || state?.mode !== 'codex') throw new Error('Codex search is not active for this session.')
      const turn = currentTurn(agent)
      if (failedTurns.get(agent.session) === turn) {
        throw new Error('Codex search is unavailable for this turn. Use web_fetch for known URLs.')
      }
      if (turn !== null) requests.set(execution, turn)
      try {
        return await webRun.execute(args, execution)
      } finally {
        requests.delete(execution)
      }
    },
  }

  ctx.effect(() => registry.register(definition), 'dsh-openai-codex: search definition')
  ctx.tools.include(registry)

  function publish(agent: Agent) {
    const state = states.get(agent)
    if (!state) return
    if (options.searchPolicy === 'external') {
      const visible = options.enabled() && state.ready
      const mode: ToolMode = visible ? 'external' : 'native'
      if (mode === state.mode) return
      state.release?.()
      delete state.release
      registry.set(agent, visible ? [definition.name] : [])
      state.mode = mode
      return
    }
    let mode: ToolMode = !options.enabled() ? 'native' : failed(agent) ? 'fetch-only' : state.ready ? 'codex' : 'native'
    // Chat can filter the root even when web_run is registered. Probe the
    // selected root before masking native search. PTC publishes bindings via run_code.
    if (mode === 'codex') {
      registry.set(agent, [definition.name])
      let admitted = false
      try {
        admitted = !!(ctx.tools.get(definition.name, agent) || ctx.tools.get('run_code', agent))
      } catch (error) {
        // A root can be temporarily absent during unload or preset rebinding.
        if (!(error instanceof Error && error.name === 'ToolRegistryUnavailableError')) {
          registry.set(agent, [])
          throw error
        }
      }
      if (!admitted) {
        registry.set(agent, [])
        mode = 'native'
      }
    }
    if (mode === state.mode) return
    const release = mode === 'native' ? undefined : agent.ctx.tools.restrict({
      deny: mode === 'codex' ? ['web_search', 'web_fetch'] : ['web_search'],
    })
    state.release?.()
    if (release) state.release = release
    else delete state.release
    registry.set(agent, mode === 'codex' ? [definition.name] : [])
    state.mode = mode
  }

  async function check(agent: Agent, signal = lifetime.signal) {
    if (lifetime.signal.aborted) return
    const state = states.get(agent) ?? { ready: false, revision: 0, mode: 'native' as const }
    states.set(agent, state)
    const revision = ++state.revision
    let ready = false
    if (options.enabled()) {
      try { ready = await options.ready(AbortSignal.any([signal, lifetime.signal])) }
      catch { signal.throwIfAborted() }
    }
    if (states.get(agent) !== state || state.revision !== revision || signal.aborted) return
    state.ready = ready
    if (agent.status !== 'running') publish(agent)
  }
  const refresh = async () => { await Promise.all(ctx.agents.list().map(agent => check(agent))) }
  // Preset recomposition emits tools/change without replacing the Agent.
  // Coalesce scope changes and wait for the next step boundary if running.
  let pending = false
  ctx.on('tools/change', () => {
    if (pending || options.searchPolicy === 'external') return
    pending = true
    queueMicrotask(() => {
      pending = false
      if (lifetime.signal.aborted) return
      for (const [agent, state] of states) {
        if (!state.ready || agent.status !== 'idle') continue
        try { publish(agent) }
        catch (error) { ctx.logger.warn('Codex search visibility refresh failed', error) }
      }
    })
  })
  ctx.on('agent/created', async ({ agent, signal }) => { await check(agent, signal) })
  ctx.on('session/event', (session, event) => {
    if (event.type !== 'turn/start' && event.type !== 'step/end' && event.type !== 'turn/end') return
    const agent = ctx.agents.get(session.id)
    if (agent?.session === session) publish(agent)
  })
  ctx.on('agent/status', ({ agent, status }) => {
    if (status === 'idle') {
      publish(agent)
      void check(agent).catch(error => { if (!lifetime.signal.aborted) ctx.logger.warn('Codex search readiness failed', error) })
    }
  })
  ctx.on('agent/disposed', ({ agent }) => {
    states.get(agent)?.release?.()
    states.delete(agent)
    registry.set(agent, [])
  })
  ctx.effect(() => () => {
    lifetime.abort()
    for (const state of states.values()) state.release?.()
    states.clear()
  }, 'dsh-openai-codex: search visibility')
  void refresh().catch(error => { if (!lifetime.signal.aborted) ctx.logger.warn('Codex search readiness failed', error) })
  return refresh
}
