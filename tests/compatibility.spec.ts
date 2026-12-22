// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
import { describe, expect, it } from 'vitest'
import {
  detectCompatibility,
  evaluateCompatibility,
  SUPPORTED_DSH_PLUGIN_API_VERSION,
  SUPPORTED_NODE_RANGE,
  SUPPORTED_PI_AI_VERSION,
} from '../src/compatibility.ts'

const compatiblePackages = {
  '@deepseek-ai/dsh-llm': '0.3.0-rc.2',
  '@deepseek-ai/dsh-llm-pi-ai': '0.3.0-rc.2',
  '@earendil-works/pi-ai': '1.9.0',
} as const

describe('compatibility contract', () => {
  it('evaluates the declared Node, DSH API, and pi-ai versions as compatible', () => {
    const report = evaluateCompatibility({ nodeVersion: 'v24.22.3', packageVersions: compatiblePackages })
    expect(report).toEqual({
      schemaVersion: 1,
      status: 'compatible',
      node: { supported: SUPPORTED_NODE_RANGE, installed: 'v24.22.3', status: 'compatible' },
      packages: {
        '@deepseek-ai/dsh-llm': { supported: SUPPORTED_DSH_PLUGIN_API_VERSION, installed: '0.3.0-rc.2', status: 'compatible' },
        '@deepseek-ai/dsh-llm-pi-ai': { supported: SUPPORTED_DSH_PLUGIN_API_VERSION, installed: '0.3.0-rc.2', status: 'compatible' },
        '@earendil-works/pi-ai': { supported: SUPPORTED_PI_AI_VERSION, installed: '1.9.0', status: 'compatible' },
      },
    })
  })

  it('matches the published peer requirements and accepts the supported runtimes', async () => {
    const { readFile } = await import('node:fs/promises')
    const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
    for (const dsh of ['0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.4']) {
      for (const pi of ['1.9.0', '1.10.0', '1.11.0']) {
        const report = evaluateCompatibility({ node: '24.22.3', packages: {
          '@deepseek-ai/dsh-llm': dsh,
          '@deepseek-ai/dsh-llm-pi-ai': dsh,
          '@earendil-works/pi-ai': pi,
        } })
        expect(report.status).toBe('compatible')
        for (const [name, entry] of Object.entries(report.packages)) {
          expect(entry.supported).toBe(manifest.peerDependencies[name])
        }
      }
    }
  })

  it.each(['1.8.9', '1.9.0-beta.1', '1.12.0', '1.9.0 || 1.10.0'])('rejects unsupported pi-ai %s', version => {
    const packages = { ...compatiblePackages, '@earendil-works/pi-ai': version }
    expect(evaluateCompatibility({ node: '24.22.3', packages }).status).toBe('incompatible')
  })

  it('marks a known version mismatch incompatible', () => {
    const report = evaluateCompatibility({
      nodeVersion: 'v24.0.0',
      packageVersions: { ...compatiblePackages, '@earendil-works/pi-ai': '0.82.2' },
    })
    expect(report.status).toBe('incompatible')
    expect(report.packages['@earendil-works/pi-ai']).toMatchObject({ installed: '0.82.2', status: 'incompatible' })
  })

  it('keeps missing metadata unknown rather than claiming compatibility', () => {
    const report = evaluateCompatibility({ nodeVersion: 'not-a-node-version', packageVersions: {} })
    expect(report.status).toBe('unknown')
    expect(report.node.status).toBe('unknown')
    expect(report.packages['@deepseek-ai/dsh-llm'].installed).toBeNull()
  })

  it('supports injected package metadata without reading paths or credentials', async () => {
    const report = await detectCompatibility({
      nodeVersion: 'v26.13.1',
      readPackageVersion: async name => compatiblePackages[name],
    })
    expect(report.status).toBe('compatible')
    expect(JSON.stringify(report)).not.toMatch(/node_modules|Users|token|credential/iu)
  })
})
