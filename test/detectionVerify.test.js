import { describe, it, expect } from 'vitest'
import {
  verifyDetection,
  summarizeVerdicts,
  unbalancedQuote,
  VERDICT_META,
} from '../src/utils/detectionVerify'
import { buildDetectionSpec } from '../src/utils/detectionSpec'

const template = {
  id: 'CVE-2021-44228',
  name: 'Apache Log4j2 Remote Code Injection',
  severity: 'critical',
  path: 'http/cves/2021/CVE-2021-44228.yaml',
  url: 'https://github.com/projectdiscovery/nuclei-templates/blob/main/http/cves/2021/CVE-2021-44228.yaml',
}

const cve = {
  cveId: 'CVE-2021-44228',
  products: ['apache:log4j'],
  affected: [
    {
      vendor: 'apache',
      product: 'log4j',
      version: null,
      range: { from: '2.0-beta9', toExclusive: '2.15.0' },
    },
  ],
  description: 'JNDI LDAP remote code execution in Apache Log4j2.',
  cwes: ['CWE-502'],
}

const spec = buildDetectionSpec(cve, template)

const byId = (checks, id) => checks.find(c => c.id === id)

describe('unbalancedQuote', () => {
  it('accepts balanced quoting', () => {
    expect(unbalancedQuote('curl -s "http://x"')).toBeNull()
    expect(unbalancedQuote('curl -s "[TARGET_URL]?id=1\'"')).toBeNull()
  })
  it('detects unclosed quotes', () => {
    expect(unbalancedQuote('curl "http://x')).toBe('"')
    expect(unbalancedQuote("curl 'http://x")).toBe("'")
  })
})

describe('verifyDetection', () => {
  it('marks the Nuclei command as template-verified for this CVE', () => {
    const result = verifyDetection('nuclei -u [TARGET_URL] -id CVE-2021-44228 -silent', {
      spec,
      template,
    })
    expect(result.verdict).toBe('template')
    expect(byId(result.checks, 'template-id').status).toBe('pass')
    expect(byId(result.checks, 'template-used').status).toBe('pass')
    expect(VERDICT_META[result.verdict].short).toBe('Template')
  })

  it('calls a product-specific step static when no template is used', () => {
    const result = verifyDetection("curl -s '[TARGET_URL]?x=log4j'", { spec, template })
    expect(result.verdict).toBe('static')
    expect(byId(result.checks, 'template-used').status).toBe('warn')
  })

  it('calls a generic step class-level, never verified', () => {
    const result = verifyDetection('curl -s "[TARGET_URL]?id=1"', { spec, template })
    expect(result.verdict).toBe('class-only')
    expect(VERDICT_META[result.verdict].short).toBe('Class-level')
  })

  it('fails unbalanced quoting', () => {
    const result = verifyDetection('curl "http://x', { spec, template })
    expect(result.verdict).toBe('failed')
    expect(byId(result.checks, 'syntax').status).toBe('fail')
  })

  it('fails destructive or dump-style commands', () => {
    const result = verifyDetection('sqlmap -u [TARGET_URL] --os-shell', { spec, template })
    expect(result.verdict).toBe('failed')
    expect(byId(result.checks, 'safety').status).toBe('fail')
  })

  it('fails when the template id does not match the CVE', () => {
    const wrong = { ...template, id: 'CVE-2021-45046' }
    const result = verifyDetection('nuclei -u [TARGET_URL] -id CVE-2021-44228', {
      spec,
      template: wrong,
    })
    expect(result.verdict).toBe('failed')
    expect(byId(result.checks, 'template-id').status).toBe('fail')
  })

  it('warns about unfilled placeholders without failing', () => {
    const result = verifyDetection('curl -s "[TARGET_URL]"', { spec })
    expect(byId(result.checks, 'placeholders').status).toBe('warn')
    expect(result.verdict).not.toBe('failed')
  })

  it('handles empty input', () => {
    expect(verifyDetection('', { spec }).verdict).toBe('failed')
    expect(verifyDetection('   ', { spec }).verdict).toBe('failed')
  })

  it('does not let a class-level step pass as verified when a template exists', () => {
    const result = verifyDetection('nmap -p 80,443 [TARGET_HOST]', { spec, template })
    expect(result.verdict).toBe('class-only')
  })
})

describe('summarizeVerdicts', () => {
  it('counts each verdict', () => {
    const summary = summarizeVerdicts([
      { verdict: 'template' },
      { verdict: 'static' },
      { verdict: 'class-only' },
      { verdict: 'class-only' },
      { verdict: 'failed' },
      null,
    ])
    expect(summary.total).toBe(5)
    expect(summary.counts).toEqual({
      template: 1,
      static: 1,
      'class-only': 2,
      failed: 1,
    })
  })
})
