/**
 * Look up the ProjectDiscovery Nuclei template for a CVE.
 *
 * The index is generated at build time by `npm run data:nuclei` and split by
 * year, so opening one guide only downloads that year's small JSON chunk
 * (~25-70 KB) instead of the whole 5,000-template catalog.
 *
 * Having a template is evidence that a known, community-maintained detector
 * exists for this CVE. It is not evidence that the detector works against the
 * user's target — nothing here is executed.
 */

const TEMPLATE_MODULES = import.meta.glob('../data/nuclei/[0-9][0-9][0-9][0-9].json')

const REPO_BLOB = 'https://github.com/projectdiscovery/nuclei-templates/blob/main/'

const CVE_RE = /^CVE-(\d{4})-(\d{4,})$/

/** Normalize user/API input to `CVE-YYYY-NNNN`, or null when it is not a CVE. */
export function normalizeCveId(value) {
  const id = String(value || '').trim().toUpperCase()
  return CVE_RE.test(id) ? id : null
}

/**
 * Build the object shown in the UI from one compact index record.
 * @param {string} id
 * @param {[string, string, string]} record - [name, severity, path]
 */
export function formatTemplateRecord(id, record) {
  if (!Array.isArray(record) || record.length < 3) return null
  const [name, severity, path] = record
  return {
    id,
    name,
    severity,
    path,
    url: `${REPO_BLOB}${path}`,
  }
}

/**
 * Fetch the Nuclei template metadata for a CVE, if one exists.
 * @param {string} cveId
 * @returns {Promise<{id: string, name: string, severity: string, path: string, url: string} | null>}
 */
export async function getNucleiTemplate(cveId) {
  const id = normalizeCveId(cveId)
  if (!id) return null

  const year = id.slice(4, 8)
  const load = TEMPLATE_MODULES[`../data/nuclei/${year}.json`]
  if (!load) return null

  let module
  try {
    module = await load()
  } catch {
    return null
  }

  const index = module?.default || module || {}
  return formatTemplateRecord(id, index[id])
}

/**
 * Command that runs only this CVE's template.
 * `-id` avoids relying on the user's directory layout for a relative -t path.
 */
export function buildNucleiCommand(cveId) {
  const id = normalizeCveId(cveId)
  return id ? `nuclei -u [TARGET_URL] -id ${id} -silent` : null
}
