/** Local media tools. The ordinary model continuation receives native parts. */
import { basename } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-working-directory'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ToolExecution } from '@deepseek-ai/dsh-tools'
import { AgentToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'
import { OPENAI_CODEX_PROVIDER } from './store.ts'
import { MEDIA_LIMIT, inspectMedia, originalAudio, planWindow, renderWindow, type View } from './media-input.ts'
import { MediaLibrary } from './media-library.ts'
import { ASTRA_MEDIA_MODEL as MODEL } from './model-catalog.ts'

type SourceArgs = { path?: string; recent_file?: number }
const fileArgs = {
  path: { type: 'string', description: 'A user-selected local recording readable from this workspace. No URLs.' },
  recent_file: { type: 'integer', description: '1 for the latest user file attachment, 2 for the preceding one.' },
} as const
const windowArgs = {
  start: { type: 'number', description: 'Inclusive start in seconds.' },
  end: { type: 'number', description: 'Exclusive end in seconds.' },
  cursor: { type: 'string', description: 'Copy next_cursor without changing other arguments.' },
} as const

export function installMedia(ctx: Context, enabled: () => boolean, library = new MediaLibrary(() => ctx.attachments),
  loadCatalog?: () => Promise<void>) {
  const registry = new AgentToolRegistry()
  const routeFor = (agent: Agent) => {
    const route = agent.model.current()
    return route?.provider === OPENAI_CODEX_PROVIDER && route.model === MODEL && enabled() ? route : undefined
  }
  function owner(exec: ToolExecution) {
    if (!exec.agent || !routeFor(exec.agent)) throw new Error('Select GPT-6.3 Astra on the Codex route.')
    exec.signal.throwIfAborted()
    return exec.agent
  }

  async function identify({ path, recent_file: recent }: SourceArgs, exec: ToolExecution) {
    const agent = owner(exec)
    const { signal } = exec
    let file, bytes: Buffer
    if (recent !== undefined) {
      if (path !== undefined || !Number.isSafeInteger(recent) || recent < 1) throw new Error('Choose one positive recent_file index or path.')
      file = agent.session.deriveMessages().flatMap(message =>
        message.role === 'user' && message.source.kind === 'user'
          ? message.content.flatMap(block => block.type === 'file' ? [block.attachment] : []) : []).at(-recent)
      if (!file) throw new Error('No matching attachment.')
      bytes = await library.read(file, signal)
    } else {
      if (!path?.trim() || /^[a-z]+:\/\//i.test(path)) throw new Error('Provide a workspace file path or recent_file index.')
      const cwd = await ctx.workingDirectory.ensure(agent, signal)
      const target = await ctx.fs.resolve(path, { cwd, signal })
      const info = await ctx.fs.stat(target, signal)
      if (info?.type !== 'file') throw new Error('Expected a regular media file.')
      bytes = Buffer.from(await ctx.fs.readBytes(target, signal, MEDIA_LIMIT))
      ctx.emit('fs/observed', target, { kind: 'present', version: info.version }, exec)
    }
    const metadata = await inspectMedia(bytes, signal)
    owner(exec)
    file ??= await ctx.attachments.saveFile({ name: basename(path!), data: bytes })
    const source_ref = await library.saveSource(agent.session.id, file, metadata, signal)
    return { source_ref, ...metadata }
  }

  async function view(source_ref: string, args: View, exec: ToolExecution) {
    const session = owner(exec).session.id
    const { file, metadata } = await library.source(session, source_ref, exec.signal)
    if (args.modalities?.length === 0) return { source_ref, ...metadata }
    const window = planWindow(source_ref, metadata, args)
    const bytes = await library.read(file, exec.signal)
    const mime = !metadata.has_video && window.audio && window.start === 0 && window.end === metadata.duration
      ? originalAudio(bytes, file.name) : undefined
    const media = mime ? { summary: 'Original audio, ' + metadata.duration + ' s.', parts: [{ mime, data: bytes }] }
      : await renderWindow(bytes, window, exec.signal)
    owner(exec)
    const media_ref = await library.savePage(session, exec.rootCallId, media, exec.signal, window.audio ? window.end - window.start : 0)
    const note = window.audio ? '' : metadata.has_audio ? ' Audio omitted.' : ' No audio track.'
    return { source_ref, media_ref, ...window, summary: media.summary + note }
  }

  const tools = [
    defineTool({
      name: 'get_metadata', description: 'Inspect a selected local recording once. Returns its source_ref, duration (seconds), dimensions, fps and tracks. Choose path or recent_file.',
      parameters: fileArgs, timeoutMs: 90000,
      output: { schema: { type: 'object', additionalProperties: true, properties: {
        source_ref: { type: 'string', required: true }, duration: { type: 'number', required: true },
        has_video: { type: 'boolean', required: true }, has_audio: { type: 'boolean', required: true },
      } }, render: (_, result) => [{ type: 'text', text: JSON.stringify(result) }] },
      execute: identify,
    }),
    defineTool({
      name: 'video_view',
      description: 'Return timestamped frames and/or native audio to the main model. Use get_metadata first. In PTC print the whole result including media_ref. Do not use for offline-only work.',
      parameters: {
        source_ref: { type: 'string', required: true, description: 'Session reference from get_metadata.' },
        ...windowArgs,
        fps: { type: 'number', description: 'Frames per second up to 60. Default sparse overview. Up to 12 frames per page.' },
        modalities: { type: 'array', items: { type: 'string', enum: ['frames', 'audio'] }, description: 'Empty for metadata, otherwise select frames, audio or both.' },
        resolution: { description: 'Maximum short side in pixels or exact dimensions, up to 4096.',
          oneOf: [{ type: 'integer' }, { type: 'object', additionalProperties: false, properties: {
            width: { type: 'integer', required: true }, height: { type: 'integer', required: true },
          } }] },
      },
      timeoutMs: 180000,
      output: { schema: { type: 'json' }, render: (_, result) => [{ type: 'text', text: JSON.stringify(result) }] },
      execute: (args, exec) => view(args.source_ref, args, exec),
    }),
    defineTool({
      name: 'audio_understanding',
      description: 'Return native audio directly to the main model. Choose one source. In PTC print the full result. Never use for offline-only work.',
      parameters: { ...fileArgs, ...windowArgs, source_ref: { type: 'string', description: 'Reuse a known audio or video source.' } },
      timeoutMs: 180000,
      output: { schema: { type: 'json' }, render: (_, result) => [{ type: 'text', text: JSON.stringify(result) }] },
      async execute(args, exec) {
        if (args.source_ref !== undefined && (args.path !== undefined || args.recent_file !== undefined)) throw new Error('Select only one source.')
        const source = args.source_ref ?? (await identify(args, exec)).source_ref
        return view(source, { ...args, modalities: ['audio'] }, exec)
      },
    }),
  ]
  const names = tools.map(tool => tool.name)
  for (const tool of tools) ctx.effect(() => registry.register(tool), 'dsh-codex: ' + tool.name)
  ctx.tools.include(registry)
  const publish = (agent: Agent) => registry.set(agent, routeFor(agent) ? names : [])
  // ToolStep is captured before adapter.prepareCall. A cold headless session has no model picker.
  ctx.on('agent/created', async ({ agent, signal }) => {
    const route = agent.model.current()
    if (route?.provider === OPENAI_CODEX_PROVIDER && route.model === MODEL && !enabled()) {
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
  ctx.on('agent/disposed', ({ agent }) => { registry.set(agent, []) })
  const refresh = () => { for (const agent of ctx.agents.list()) publish(agent) }
  refresh()
  return refresh
}
