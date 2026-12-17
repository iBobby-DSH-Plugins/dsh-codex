import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { promptDefines, reflow } from '../scripts/prompt-markdown.mjs'
import { imagegenTool } from '../src/imagegen.ts'
import { webRunTool } from '../src/web-run.ts'
import { compiledPrompt } from './prompt-fixtures.ts'

const defines = promptDefines()
const files = readdirSync(new URL('../prompts/', import.meta.url)).filter(file => file.endsWith('.md')).sort()

function keyOf(file: string): string {
  return '__PROMPT_' + file.slice(0, -3).replaceAll('-', '_').toUpperCase() + '__'
}

describe('Markdown prompts', () => {
  it('keeps editable prompt files wrapped at 80 columns and removes soft wraps at build time', () => {
    for (const file of files) {
      const source = readFileSync(new URL(`../prompts/${file}`, import.meta.url), 'utf8')
      expect(reflow(source, 80), file).toBe(source)
      for (const [index, line] of source.split('\n').entries()) {
        expect(line.length, `${file}:${index + 1}`).toBeLessThanOrEqual(80)
      }
      const compiled = compiledPrompt(keyOf(file))
      expect(compiled, file).toBe(reflow(source).trimEnd())
      expect(compiled, file).not.toMatch(/\\\n/)
    }
    expect(Object.keys(defines).sort()).toEqual(files.map(keyOf).sort())
  })

  it('keeps shared media understanding text while substituting each recording detail', () => {
    const common = compiledPrompt('__PROMPT_MEDIA_UNDERSTANDING__')
    expect(common).toContain('\n{{DETAIL}}\n')
    const audio = common.replace('{{DETAIL}}', compiledPrompt('__PROMPT_MEDIA_UNDERSTANDING_AUDIO__'))
    const video = common.replace('{{DETAIL}}', compiledPrompt('__PROMPT_MEDIA_UNDERSTANDING_VIDEO__'))
    expect(audio.split('\n')).toHaveLength(3)
    expect(video.split('\n')).toHaveLength(3)
    expect(audio.split('\n')[0]).toBe(video.split('\n')[0])
    expect(audio.split('\n')[2]).toBe(video.split('\n')[2])
    expect(audio).toContain('Call audio_understanding')
    expect(video).toContain('Call get_metadata')
    expect(audio).not.toContain('{{DETAIL}}')
    expect(video).not.toContain('{{DETAIL}}')
  })

  it('serves compiled prompt text from the imagegen and web_run tool definitions', () => {
    const imagegen = imagegenTool({} as never, {} as never, {} as never)
    expect(imagegen.description).toBe(compiledPrompt('__PROMPT_IMAGEGEN_TOOL__'))
    const webRun = webRunTool({
      credentials: {} as never,
      model: 'gpt-5.6-sol',
      mode: 'indexed',
      contextSize: 'high',
      maxOutputTokens: 3_500,
      resolveRequestId: () => 'test-search',
    })
    expect(webRun.description).toBe(compiledPrompt('__PROMPT_WEB_RUN_TOOL__'))
  })
})
