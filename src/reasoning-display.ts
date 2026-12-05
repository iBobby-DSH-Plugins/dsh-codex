import type { AssistantMessage, ContentBlock, ReplayEnvelope, StreamChunk } from '@deepseek-ai/dsh-llm'

const REPLAY_KIND = 'dsh-codex-grouped-reasoning'

interface ReasoningPart {
  index: number
  text: string
  closed: boolean
}

interface ReasoningGroup {
  index: number
  parts: ReasoningPart[]
  sealed: boolean
  text: string
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined
}

function joined(parts: readonly { text: string }[]): string {
  return parts.map(part => part.text).filter(Boolean).join('\n')
}

function displayText(text: string, complete = true): string {
  const paragraphs = text.split(/(\r?\n[ \t]*\r?\n)/u)
  const pending = paragraphs.at(-1)?.trimStart() ?? ''
  if (!complete && (pending === '*' || pending.startsWith('**'))) {
    // Wait for the paragraph boundary before deciding whether its bold is an outer wrapper.
    paragraphs.pop()
  }
  const display = paragraphs.map((paragraph, index) => {
    if (index % 2 !== 0) return paragraph
    const match = /^(\s*)\*\*([^*][\s\S]*?)\*\*(\s*)$/u.exec(paragraph)
    const inner = match?.[2]
    if (!match || !inner || inner.includes('**') || inner.endsWith('*') || inner.endsWith('\\')) return paragraph
    return `${match[1]}${inner}${match[3]}`
  }).join('')
  return complete ? display : display.trimEnd()
}

function* showReasoning(group: ReasoningGroup, force = false): Iterable<StreamChunk> {
  const ready: { text: string }[] = []
  for (const part of group.parts) {
    ready.push({ text: displayText(part.text, part.closed || force) })
    if (!part.closed && !force) break
  }
  const text = joined(ready)
  if (text.startsWith(group.text) && text.length > group.text.length) {
    const delta = text.slice(group.text.length)
    group.text = text
    yield { type: 'reasoning-delta', index: group.index, text: delta }
  }
  if (force || (group.sealed && group.parts.every(part => part.closed))) {
    yield { type: 'block-end', index: group.index, block: { type: 'reasoning', text } }
  }
}

/** Expose one DSH block per adjacent run, retaining native metadata per item. */
export async function* mergeCodexReasoning(stream: AsyncIterable<StreamChunk>): AsyncIterable<StreamChunk> {
  type Member = { type: string; position: number; group?: ReasoningGroup; part?: ReasoningPart }
  const members = new Map<number, Member>()
  const visible: Member[] = []
  const openGroups = new Set<ReasoningGroup>()
  let tail: ReasoningGroup | undefined

  for await (const chunk of stream) {
    if (chunk.type === 'finish') {
      for (const group of openGroups) yield* showReasoning(group, true)
      const replay = chunk.replayState
      const response = record(replay?.response)
      const needsRestoration = (member: Member): boolean => member.group !== undefined
        && (member.group.parts.length > 1 || (member.part !== undefined && displayText(member.part.text) !== member.part.text))
      if (replay === undefined || !visible.some(needsRestoration)) {
        yield chunk
      } else if (response?.['kind'] === 'pi-ai' && response['version'] === 2
        && response['api'] === 'openai-codex-responses' && replay.blocks?.length === members.size
        && [...members.values()].every(member => record(replay.blocks?.[member.position])?.['type'] === member.type)) {
        const blocks = replay.blocks
        yield {
          ...chunk,
          replayState: {
            response: { ...response, kind: REPLAY_KIND, version: 2 },
            blocks: visible.map(member => member.group !== undefined && needsRestoration(member)
              ? { type: 'reasoning', parts: member.group.parts.map(part => ({
                text: part.text, metadata: blocks[members.get(part.index)!.position],
              })) }
              : blocks[member.position]),
          },
        }
      } else {
        yield { type: 'finish', reason: chunk.reason }
      }
      continue
    }
    if (chunk.type === 'usage') {
      yield chunk
      continue
    }
    const index = chunk.index
    let member = members.get(index)
    if (member === undefined) {
      const type = chunk.type === 'block-start' ? chunk.blockType
        : chunk.type === 'block-end' ? chunk.block.type
        : chunk.type === 'reasoning-delta' ? 'reasoning'
        : chunk.type === 'text-delta' ? 'text' : 'tool-call'
      member = { type, position: members.size }
      members.set(index, member)
      if (type === 'reasoning') {
        const part = { index, text: '', closed: false }
        if (tail === undefined) {
          tail = { index, parts: [], sealed: false, text: '' }
          openGroups.add(tail)
          visible.push(member)
          yield { type: 'block-start', index, blockType: 'reasoning' }
        }
        tail.parts.push(part)
        member.group = tail
        member.part = part
      } else {
        if (tail !== undefined) {
          tail.sealed = true
          if (tail.parts.every(part => part.closed)) {
            yield* showReasoning(tail)
            openGroups.delete(tail)
          }
          tail = undefined
        }
        visible.push(member)
      }
    }

    const { group, part } = member
    if (group === undefined || part === undefined) {
      yield chunk
      continue
    }
    if (part.closed) continue
    if (chunk.type === 'reasoning-delta') part.text += chunk.text
    else if (chunk.type === 'block-end' && chunk.block.type === 'reasoning') {
      part.text = chunk.block.text
      part.closed = true
    } else continue
    yield* showReasoning(group)
    if (group.sealed && group.parts.every(part => part.closed)) openGroups.delete(group)
  }
}

/** Expand a detached request message before the regular pi-ai replay validator. */
export function expandCodexReasoning(message: AssistantMessage): AssistantMessage {
  const replay = record(message.source.replayState)
  const response = record(replay?.['response'])
  const version = response?.['version']
  if (response?.['kind'] !== REPLAY_KIND || (version !== 1 && version !== 2)) return message
  const metadata = replay?.['blocks']
  if (!Array.isArray(metadata) || metadata.length !== message.content.length) return message

  const content: ContentBlock[] = []
  const blocks: unknown[] = []
  for (const [index, block] of message.content.entries()) {
    const entry = record(metadata[index])
    if (entry?.['type'] !== block.type) return message
    const parts = entry['parts']
    if (parts === undefined) {
      content.push(block)
      blocks.push(entry)
      continue
    }
    if (block.type !== 'reasoning' || !Array.isArray(parts) || parts.length < (version === 1 ? 2 : 1)) return message
    const native: { text: string; metadata: Record<string, unknown> }[] = []
    for (const value of parts) {
      const part = record(value)
      const partMetadata = record(part?.['metadata'])
      const text = part?.['text']
      if (typeof text !== 'string' || partMetadata?.['type'] !== 'reasoning') return message
      native.push({ text, metadata: partMetadata })
    }
    const visible = version === 1 ? native : native.map(part => ({ text: displayText(part.text) }))
    if (joined(visible) !== block.text) return message
    for (const part of native) {
      content.push({ type: 'reasoning', text: part.text })
      blocks.push(part.metadata)
    }
  }

  const replayState: ReplayEnvelope = { response: { ...response, kind: 'pi-ai', version: 2 }, blocks }
  return { ...message, content, source: { ...message.source, replayState } }
}
