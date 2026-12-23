/**
 * Quality gate for programmatically generated CVE pages.
 *
 * Google's scaled-content policies penalise mass-produced pages that carry no
 * unique value. A CVE earns an indexable page only when the build-time
 * snapshot has a meaningful description plus enough independent signals
 * (CVSS, CWE, affected products, KEV, EPSS, Nuclei template). Everything else
 * is still reachable for users but is emitted with `noindex, follow`.
 */

/** Map a CVSS score to the severity slug used by hub URLs. */
export function severityBucket(score) {
  if (score == null || score === '') return 'unknown'
  const n = Number(score)
  if (!Number.isFinite(n)) return 'unknown'
  if (n >= 9) return 'critical'
  if (n >= 7) return 'high'
  if (n >= 4) return 'medium'
  return 'low'
}

/** Evaluate whether a snapshot CVE record deserves an indexable page. */
export function evaluateCveQuality(cve) {
  if (!cve || typeof cve !== 'object') {
    return { indexable: false, score: 0, reasons: ['missing record'] }
  }
  const reasons = []
  const desc = String(cve.description || '').trim()
  // Concise vendor descriptions (e.g. "Windows LSA Spoofing Vulnerability",
  // 34 chars) are normal on NVD, especially for CISA KEV entries. Require a
  // real sentence fragment rather than an arbitrary 40-char cutoff.
  const meaningfulDesc =
    desc.length >= 20 &&
    /[a-z]{3}/i.test(desc) &&
    desc !== 'No description available.' &&
    desc !== 'No description.' &&
    !/^\s*rejected/i.test(desc)
  if (!meaningfulDesc) reasons.push('thin description')

  const hasCvss = typeof cve.best_cvss?.score === 'number' && !Number.isNaN(cve.best_cvss.score)
  const hasCwe = Array.isArray(cve.cwes) && cve.cwes.length > 0
  const hasProducts = Array.isArray(cve.products) && cve.products.length > 0
  const hasKev = Boolean(cve.kev)
  const hasEpss = typeof cve.epss?.score === 'number' && !Number.isNaN(cve.epss.score)
  const hasNuclei = Boolean(cve.nuclei?.path || cve.nuclei?.name)

  const signals = [hasCvss, hasCwe, hasProducts, hasKev, hasEpss, hasNuclei].filter(Boolean).length
  if (signals < 3) reasons.push('too few independent signals')
  if (!hasCvss && !hasKev) reasons.push('no CVSS score and not in CISA KEV')

  const indexable = meaningfulDesc && (hasCvss || hasKev) && signals >= 3
  return { indexable, score: signals, reasons: indexable ? [] : reasons }
}
