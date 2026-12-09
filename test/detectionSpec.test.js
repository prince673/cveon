import { describe, it, expect } from 'vitest'
import { buildDetectionSpec, productTokens } from '../src/utils/detectionSpec'

const log4shell = {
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
  description:
    'Apache Log4j2 JNDI features do not protect against attacker controlled LDAP ' +
    'and other JNDI related endpoints, allowing remote code execution.',
  cwes: ['CWE-502'],
}

describe('productTokens', () => {
  it('extracts vendor and product tokens from CPE pairs', () => {
    expect(productTokens(log4shell)).toEqual(expect.arrayContaining(['apache', 'log4j']))
  })

  it('extracts from full CPE strings and splits hyphenated products', () => {
    const tokens = productTokens({
      products: ['cpe:2.3:a:apache:tomcat-catalina:*:*:*:*:*:*:*:*'],
    })
    expect(tokens).toEqual(expect.arrayContaining(['apache', 'tomcat', 'tomcat-catalina']))
  })

  it('drops generic words', () => {
    const tokens = productTokens({ products: ['the:before'] })
    expect(tokens).toEqual([])
  })
})

describe('buildDetectionSpec', () => {
  it('derives a version signal and a callback signal from the CVE', () => {
    const spec = buildDetectionSpec(log4shell, {
      id: 'CVE-2021-44228',
      name: 'Apache Log4j2 Remote Code Injection',
      severity: 'critical',
      path: 'http/cves/2021/CVE-2021-44228.yaml',
      url: 'https://github.com/x',
    })
    expect(spec.cveId).toBe('CVE-2021-44228')
    expect(spec.hasVersionRange).toBe(true)
    expect(spec.signals.map(s => s.id)).toEqual(expect.arrayContaining(['version', 'callback']))
    expect(spec.template.id).toBe('CVE-2021-44228')
    expect(spec.expected.length).toBe(spec.signals.length)
  })

  it('marks a missing CVE id and has no template', () => {
    const spec = buildDetectionSpec({ description: 'some issue' })
    expect(spec.cveId).toBeNull()
    expect(spec.template).toBeNull()
    expect(spec.hasVersionRange).toBe(false)
    expect(spec.productTokens).toEqual([])
    expect(spec.signals).toEqual([])
  })

  it('adds a version signal when only products are known', () => {
    const spec = buildDetectionSpec({
      cveId: 'CVE-2020-0001',
      products: ['acme:widget'],
      description: 'A very generic issue.',
    })
    expect(spec.signals[0].id).toBe('version')
    expect(spec.hasVersionRange).toBe(false)
  })
})
