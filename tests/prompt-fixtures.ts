import { promptDefines } from '../scripts/prompt-markdown.mjs'

const defines = promptDefines()

/** Return the JSON string literal value compiled for one prompt macro. */
export function compiledPrompt(key: string): string {
  const encoded = defines[key]
  if (encoded === undefined) throw new Error(`Prompt define ${key} is missing`)
  return JSON.parse(encoded) as string
}
