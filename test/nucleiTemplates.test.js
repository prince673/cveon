import { describe, it, expect } from 'vitest'
import {
  normalizeCveId,
  formatTemplateRecord,
  getNucleiTemplate,
  buildNucleiCommand,
} from '../src/utils/nucleiTemplates'

describe('Nuclei CVE template lookup', () => {
  it('normalizes CVE ids', () => {
    expect(normalizeCveId(' cve-2021-44228 ')).toBe('CVE-2021-44228')
    expect(normalizeCveId('CVE-2021-44228')).toBe('CVE-2021-44228')
    expect(normalizeCveId('not-a-cve')).toBeNull()
    expect(normalizeCveId('')).toBeNull()
    expect(normalizeCveId(null)).toBeNull()
  })

  it('formats a compact index record into template metadata', () => {
    const t = formatTemplateRecord('CVE-2021-44228', [
      'Apache Log4j2 Remote Code Injection',
      'critical',
      'http/cves/2021/CVE-2021-44228.yaml',
    ])
    expect(t.id).toBe('CVE-2021-44228')
    expect(t.name).toMatch(/Log4j2/)
    expect(t.severity).toBe('critical')
    expect(t.url).toContain('github.com/projectdiscovery/nuclei-templates')
    expect(formatTemplateRecord('CVE-2021-44228', ['only-name'])).toBeNull()
  })

  it('finds the Log4Shell template in the shipped index', async () => {
    const t = await getNucleiTemplate('CVE-2021-44228')
    expect(t).not.toBeNull()
    expect(t.id).toBe('CVE-2021-44228')
    expect(t.severity).toBe('critical')
    expect(t.path).toMatch(/cves\/2021\/CVE-2021-44228\.yaml$/)
  })

  it('returns null for a CVE without a template or without a year chunk', async () => {
    expect(await getNucleiTemplate('CVE-1999-9999')).toBeNull()
    expect(await getNucleiTemplate('nonsense')).toBeNull()
  })

  it('builds a command that runs only this CVE template', () => {
    expect(buildNucleiCommand('cve-2021-44228')).toBe(
      'nuclei -u [TARGET_URL] -id CVE-2021-44228 -silent',
    )
    expect(buildNucleiCommand('bad')).toBeNull()
  })
})
