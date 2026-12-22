// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
import type { Context } from '@deepseek-ai/cordis'
import type { ToolExecution } from '@deepseek-ai/dsh-tools'

function configuredModel(exec: ToolExecution): { provider: string; model: string } | undefined {
  const configured = exec.agent?.session.requestHeader()?.config
  const provider = configured?.provider ?? exec.agent?.options.provider
  const model = configured?.model ?? exec.agent?.options.model
  return provider === undefined || model === undefined ? undefined : { provider, model }
}

/** Whether the current route declares image input, without throwing for text-only or unresolved routes. */
export async function modelSupportsImageInput(
  ctx: Context,
  exec: ToolExecution,
): Promise<boolean> {
  const route = configuredModel(exec)
  if (route === undefined) return false
  try {
    const info = await ctx.llm.resolveModelInfo(route.provider, route.model, exec.signal)
    return info.inputModalities?.includes('image') === true
  } catch (error) {
    if (exec.signal.aborted) throw error
    return false
  }
}

/** Require the current conversation model to accept the image block a tool returns. */
export async function assertImageCapable(
  ctx: Context,
  exec: ToolExecution,
  action: string,
): Promise<void> {
  const route = configuredModel(exec)
  if (route === undefined) {
    throw new Error(`cannot ${action}: the current model route is unavailable`)
  }
  const { provider, model } = route
  const info = await ctx.llm.resolveModelInfo(provider, model, exec.signal)
  if (info.inputModalities === undefined || !info.inputModalities.includes('image')) {
    throw new Error(`cannot ${action}: model "${model}" does not declare image input`)
  }
}
