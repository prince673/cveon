import { severityLabel } from './formatters.js'

/**
 * Shared CVE record normalization used by both the browser lookup layer and
 * the build-time SEO snapshot generator. Keep this module free of browser APIs.
 */

export function parseDate(dateStr) {
  if (!dateStr) return null
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? null : d.toISOString()
}

/**
 * Flatten NVD `configurations[].nodes[].cpeMatch[]` into affected component
 * records with their version ranges. Detection verification uses these ranges
 * to decide whether a version check is meaningful for a given CVE.
 *
 * @param {Array} configurations - NVD configurations array
 * @returns {Array<{part: string, vendor: string, product: string, version: string|null, vulnerable: boolean, range: {from: string|null, fromExclusive: string|null, to: string|null, toExclusive: string|null}}>}
 */
export function parseCpeAffected(configurations) {
  const out = []
  const seen = new Set()

  for (const config of configurations || []) {
    for (const node of config.nodes || []) {
      for (const match of node.cpeMatch || []) {
        const criteria = match.criteria || match.cpe23Uri || ''
        const parts = criteria.split(':')
        if (parts.length < 6 || !parts[3] || !parts[4]) continue

        const record = {
          part: parts[2] || '',
          vendor: parts[3].toLowerCase(),
          product: parts[4].toLowerCase(),
          version:
            parts[5] && parts[5] !== '*' && parts[5] !== '-' ? parts[5] : null,
          vulnerable: match.vulnerable !== false,
          range: {
            from: match.versionStartIncluding || null,
            fromExclusive: match.versionStartExcluding || null,
            to: match.versionEndIncluding || null,
            toExclusive: match.versionEndExcluding || null,
          },
        }

        const key = JSON.stringify(record)
        if (!seen.has(key)) {
          seen.add(key)
          out.push(record)
        }
      }
    }
  }

  return out
}

export function normalizeNvdData(data) {
  const descriptions = data.descriptions || []
  const descObj = descriptions.find(d => d.lang === 'en') || descriptions[0] || {}
  const description = descObj.value || 'No description available.'

  const metrics = data.metrics || {}
  const cvss40 = metrics.cvssMetricV40?.[0]
  const cvss31 = metrics.cvssMetricV31?.[0]
  const cvss30 = metrics.cvssMetricV30?.[0]
  const cvss2 = metrics.cvssMetricV2?.[0]

  const cvss_scores = []
  for (const [entry, ver] of [
    [cvss40, '4.0'],
    [cvss31, '3.1'],
    [cvss30, '3.0'],
    [cvss2, '2.0'],
  ]) {
    if (entry) {
      const cd = entry.cvssData || entry
      const score = cd.baseScore ?? entry.baseScore ?? null
      cvss_scores.push({
        version: ver,
        score: score !== null ? parseFloat(score) : null,
        severity: entry.baseSeverity || severityLabel(score),
        vector_string: cd.vectorString || entry.vectorString || null,
        attack_vector: cd.attackVector || null,
        attack_complexity: cd.attackComplexity || null,
        privileges_required: cd.privilegesRequired || null,
        user_interaction: cd.userInteraction || null,
        scope: cd.scope || null,
        confidentiality: cd.confidentialityImpact || null,
        integrity: cd.integrityImpact || null,
        availability: cd.availabilityImpact || null,
      })
    }
  }

  const cwes = []
  for (const w of data.weaknesses || []) {
    for (const d of w.description || []) {
      if (d.value && d.value.startsWith('CWE-')) {
        cwes.push(d.value)
      }
    }
  }

  const products = []
  for (const config of data.configurations || []) {
    for (const node of config.nodes || []) {
      for (const match of node.cpeMatch || []) {
        const cpe = match.criteria || ''
        const parts = cpe.split(':')
        if (parts.length > 4) {
          products.push(`${parts[3]}:${parts[4]}`)
        }
      }
    }
  }

  const references = (data.references || []).map(r => r.url).filter(Boolean)
  const affected = parseCpeAffected(data.configurations)

  return {
    description,
    published_date: parseDate(data.published),
    modified_date: parseDate(data.lastModified),
    cvss_scores,
    cwes: [...new Set(cwes)],
    products: [...new Set(products)],
    affected,
    references: [...new Set(references)],
  }
}

export function normalizeCirclData(data) {
  let description = ''
  if (typeof data.summary === 'string') {
    description = data.summary
  } else if (data.summary && typeof data.summary.description === 'string') {
    description = data.summary.description
  }

  const cvssData = typeof data.cvss === 'object' && data.cvss ? data.cvss : {}
  const cvss3Score = data.cvss3 ?? cvssData.score ?? null
  const cvss2Score = cvssData.score ?? null

  const cvss_scores = []
  if (cvss3Score !== null) {
    const s = parseFloat(cvss3Score)
    cvss_scores.push({
      version: '3.1',
      score: isNaN(s) ? null : s,
      severity: severityLabel(s),
      vector_string: data['cvss3-vector'] || cvssData.vector || null,
      attack_vector: null,
      attack_complexity: null,
      privileges_required: null,
      user_interaction: null,
      scope: null,
      confidentiality: null,
      integrity: null,
      availability: null,
    })
  }

  if (cvss2Score !== null && cvss2Score !== cvss3Score) {
    const s = parseFloat(cvss2Score)
    cvss_scores.push({
      version: '2.0',
      score: isNaN(s) ? null : s,
      severity: severityLabel(s),
      vector_string: null,
      attack_vector: null,
      attack_complexity: null,
      privileges_required: null,
      user_interaction: null,
      scope: null,
      confidentiality: null,
      integrity: null,
      availability: null,
    })
  }

  const cwes = []
  if (Array.isArray(data.cwe)) {
    for (const c of data.cwe) {
      if (typeof c === 'string') cwes.push(c)
      else if (c && c.name) cwes.push(c.name)
    }
  } else if (typeof data.cwe === 'string') {
    cwes.push(data.cwe)
  }

  const products = Array.isArray(data.vulnerable_product_list) ? data.vulnerable_product_list : []
  const references = Array.isArray(data.references) ? data.references : []
  // CIRCL exposes CPEs as a flat list, without version ranges.
  const affected = parseCpeAffected([
    { nodes: [{ cpeMatch: products.map(criteria => ({ criteria })) }] },
  ])

  return {
    description,
    published_date: parseDate(data.Published),
    modified_date: parseDate(data.Modified),
    cvss_scores,
    cwes: [...new Set(cwes)],
    products: [...new Set(products)],
    affected,
    references: [...new Set(references)],
  }
}
