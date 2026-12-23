import { formatDate } from '../../utils/formatters'
import { withBase } from '../../seo/config'
import {
  buildCveFaq,
  cveDisplayName,
  cweName,
  groupAffected,
  productLabel,
} from '../../seo/content'

function SectionHeading({ id, children }) {
  return (
    <h2 id={id} className="text-base font-semibold text-gray-100 mt-8 mb-3 first:mt-0">
      {children}
    </h2>
  )
}

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="section-label mb-1">{label}</dt>
      <dd className="text-sm text-gray-200 break-words">{children}</dd>
    </div>
  )
}

function SeverityChip({ score }) {
  if (score == null) return null
  const n = Number(score)
  const cls = n >= 9 ? 'text-red-400 border-red-500/40 bg-red-500/10'
    : n >= 7 ? 'text-orange-400 border-orange-500/40 bg-orange-500/10'
    : n >= 4 ? 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10'
    : 'text-green-400 border-green-500/40 bg-green-500/10'
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-mono font-semibold ${cls}`}>
      {n.toFixed(1)}
    </span>
  )
}

/**
 * Static, data-driven article rendered for every CVE page (server and client).
 * It gives each page unique, visible content — summary, affected products,
 * exploitation/risk facts, detection, remediation, FAQ, references and
 * internal links — without relying on the interactive tabs.
 */
export default function SeoContent({ cve, guide, relatedCves = [], buildDate }) {
  if (!cve) return null

  const id = cve.cve_id
  const name = cveDisplayName(cve)
  const faqs = buildCveFaq(cve, buildDate)
  const affected = groupAffected(cve)
  const products = cve.products || []
  const cwes = (cve.cwes || []).filter(c => c && !c.startsWith('NVD-'))
  const references = [...new Set((cve.references || []).filter(Boolean))].slice(0, 12)
  const detectSteps = (guide?.detect || []).slice(0, 4)
  const mitigateSteps = (guide?.mitigate || []).slice(0, 6)
  const risk = cve.risk
  const kev = cve.kev
  const epssPct = Number.isFinite(Number(cve.epss?.score))
    ? `${(Number(cve.epss.score) * 100).toFixed(2)}%`
    : null
  const epssPctile = Number.isFinite(Number(cve.epss?.percentile))
    ? `${(Number(cve.epss.percentile) * 100).toFixed(1)}th percentile`
    : null

  return (
    <article className="card mt-6" aria-labelledby="cve-analysis-heading">
      <header className="mb-5">
        <h2 id="cve-analysis-heading" className="text-lg font-semibold text-gray-100">
          {id}: {name} — vulnerability analysis, affected products and remediation
        </h2>
        <p className="text-xs text-gray-500 mt-1.5">
          Compiled from NVD, CISA KEV, FIRST EPSS and the ProjectDiscovery Nuclei template index
          {buildDate ? ` · snapshot ${formatDate(buildDate)}` : ''}. For authorized security assessment and defensive verification only.
        </p>
      </header>

      <section aria-labelledby="cve-overview">
        <SectionHeading id="cve-overview">What is {id}?</SectionHeading>
        <p className="text-sm text-[#adbac7] leading-relaxed whitespace-pre-line">{cve.description}</p>
        <dl className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4 pt-4 border-t border-dark-border">
          <Fact label="CVE ID"><span className="font-mono">{id}</span></Fact>
          <Fact label="Published">{cve.published_date ? formatDate(cve.published_date) : '—'}</Fact>
          <Fact label="Last modified">{cve.modified_date ? formatDate(cve.modified_date) : '—'}</Fact>
          <Fact label="Weakness">
            {cwes.length ? cwes.map(c => `${c} ${cweName(c)}`).join('; ') : 'Not classified'}
          </Fact>
        </dl>
      </section>

      <section aria-labelledby="cve-affected">
        <SectionHeading id="cve-affected">Affected products and versions</SectionHeading>
        {affected.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-dark-border text-[11px] uppercase tracking-wide text-gray-500">
                  <th className="py-2 pr-4 font-medium">Product</th>
                  <th className="py-2 font-medium">Affected versions</th>
                </tr>
              </thead>
              <tbody>
                {affected.slice(0, 14).map(a => (
                  <tr key={`${a.vendor}:${a.product}`} className="border-b border-dark-border/60 align-top">
                    <td className="py-2 pr-4 text-gray-200">
                      <span className="text-gray-500">{a.vendor}</span> {productLabel(a.product)}
                    </td>
                    <td className="py-2 font-mono text-xs text-[#adbac7]">
                      {a.ranges.length ? a.ranges.slice(0, 4).join('; ') : 'all versions'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : products.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {products.slice(0, 16).map(p => (
              <li key={p} className="pill font-mono text-xs text-gray-300">{p}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">
            NVD has no structured CPE configuration for this record. Check the vendor advisory in the references below for affected versions.
          </p>
        )}
        {affected.length > 14 && (
          <p className="text-xs text-gray-500 mt-2">
            Showing 14 of {cve.affectedTotal || affected.length} affected product entries in this analysis. The complete configuration list is on the
            {' '}<a href={`https://nvd.nist.gov/vuln/detail/{id}`} target="_blank" rel="noopener noreferrer" className="text-accent-cyan hover:underline">NVD record</a>.
          </p>
        )}
      </section>

      <section aria-labelledby="cve-risk">
        <SectionHeading id="cve-risk">Severity, exploitation and risk</SectionHeading>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <tbody>
              <tr className="border-b border-dark-border/60">
                <th scope="row" className="py-2 pr-4 text-gray-400 font-medium w-44">CVSS base score</th>
                <td className="py-2 text-gray-200">
                  {cve.best_cvss?.score != null ? (
                    <>
                      <SeverityChip score={cve.best_cvss.score} />{' '}
                      <span className="text-gray-300">{cve.best_cvss.severity}</span>
                      <span className="text-gray-500"> · {cve.best_cvss.version}</span>
                      {cve.best_cvss.vector_string && (
                        <code className="block mt-1 text-xs text-gray-500 break-all">{cve.best_cvss.vector_string}</code>
                      )}
                    </>
                  ) : 'No CVSS score published'}
                </td>
              </tr>
              <tr className="border-b border-dark-border/60">
                <th scope="row" className="py-2 pr-4 text-gray-400 font-medium">FIRST EPSS</th>
                <td className="py-2 text-gray-200">
                  {epssPct
                    ? <>{epssPct} probability of exploitation in 30 days{epssPctile ? ` (${epssPctile})` : ''}</>
                    : 'No EPSS score available'}
                </td>
              </tr>
              <tr className="border-b border-dark-border/60">
                <th scope="row" className="py-2 pr-4 text-gray-400 font-medium">CISA KEV</th>
                <td className="py-2 text-gray-200">
                  {kev ? (
                    <>
                      <span className="text-red-400 font-semibold">Listed — confirmed exploited in the wild</span>
                      {kev.date_added && <span className="text-gray-500"> · added {formatDate(kev.date_added)}</span>}
                      {kev.due_date && <span className="text-gray-500"> · due {formatDate(kev.due_date)}</span>}
                      {kev.known_ransomware_campaign_use && <span className="text-red-400"> · known ransomware use</span>}
                      {kev.required_action && <span className="block text-xs text-gray-400 mt-1">Required action: {kev.required_action}</span>}
                    </>
                  ) : 'Not listed in the CISA KEV catalog'}
                </td>
              </tr>
              <tr className="border-b border-dark-border/60">
                <th scope="row" className="py-2 pr-4 text-gray-400 font-medium">Detection template</th>
                <td className="py-2 text-gray-200">
                  {cve.nuclei?.name
                    ? <>Nuclei template available: <span className="text-gray-300">{cve.nuclei.name}</span> ({cve.nuclei.severity})</>
                    : 'No CVE-specific Nuclei template indexed'}
                </td>
              </tr>
              {risk && (
                <tr>
                  <th scope="row" className="py-2 pr-4 text-gray-400 font-medium">CVEon risk score</th>
                  <td className="py-2 text-gray-200">
                    <strong className="text-gray-100">{risk.score}/100</strong> · {risk.level} · priority {risk.priority}
                    {risk.reasons?.length > 0 && (
                      <span className="block text-xs text-gray-500 mt-1">{risk.reasons.join(' · ')}</span>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {(detectSteps.length > 0 || cve.nuclei) && (
        <section aria-labelledby="cve-detection">
          <SectionHeading id="cve-detection">Detection and verification</SectionHeading>
          {cve.nuclei?.name && (
            <p className="text-sm text-gray-400 leading-relaxed mb-3">
              The ProjectDiscovery Nuclei template <strong className="text-gray-200">{cve.nuclei.name}</strong> ({cve.nuclei.severity} severity) is indexed for this CVE and can be reviewed in the interactive guide above. Detection steps are verified statically — CVEon never executes commands against a target.
            </p>
          )}
          {detectSteps.length > 0 && (
            <ol className="space-y-3">
              {detectSteps.map((step, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium text-gray-200">{step.t}</span>
                  {step.b && <p className="text-gray-400 leading-relaxed mt-0.5">{step.b}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {mitigateSteps.length > 0 && (
        <section aria-labelledby="cve-remediation">
          <SectionHeading id="cve-remediation">Remediation and mitigation</SectionHeading>
          {kev?.required_action && (
            <p className="text-sm text-red-300/90 leading-relaxed mb-3">
              <strong>CISA required action:</strong> {kev.required_action}
            </p>
          )}
          <ol className="space-y-3">
            {mitigateSteps.map((step, i) => (
              <li key={i} className="text-sm">
                <span className="font-medium text-gray-200">{step.t}</span>
                {step.b && <p className="text-gray-400 leading-relaxed mt-0.5">{step.b}</p>}
              </li>
            ))}
          </ol>
          <p className="text-xs text-gray-500 mt-3">
            Always confirm fixed versions in the vendor advisory. Patch or mitigate internet-facing affected systems first.
          </p>
        </section>
      )}

      {faqs.length > 0 && (
        <section aria-labelledby="cve-faq">
          <SectionHeading id="cve-faq">Frequently asked questions</SectionHeading>
          <div className="space-y-4">
            {faqs.map(f => (
              <div key={f.q}>
                <h3 className="text-sm font-medium text-gray-200 mb-1">{f.q}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {relatedCves.length > 0 && (
        <section aria-labelledby="cve-related">
          <SectionHeading id="cve-related">Related CVEs</SectionHeading>
          <ul className="flex flex-wrap gap-2">
            {relatedCves.map(r => (
              <li key={r.cveId}>
                <a
                  href={withBase(`/cve/${r.cveId}/`)}
                  className="inline-flex items-center gap-2 pill font-mono text-xs text-gray-200 hover:border-[#484f58] transition-colors"
                >
                  {r.cveId}
                  {r.score != null && <SeverityChip score={r.score} />}
                  {r.kev && <span className="text-red-400 text-[10px] font-semibold">KEV</span>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {references.length > 0 && (
        <section aria-labelledby="cve-references">
          <SectionHeading id="cve-references">References and advisories</SectionHeading>
          <ul className="space-y-1.5">
            {references.map(url => (
              <li key={url} className="text-xs break-all">
                <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-cyan hover:underline">
                  {url}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500 mt-3">
            Canonical sources:{' '}
            <a href={`https://nvd.nist.gov/vuln/detail/${id}`} target="_blank" rel="noopener noreferrer" className="text-accent-cyan hover:underline">NVD</a>,{' '}
            <a href={`https://www.cve.org/CVERecord?id=${id}`} target="_blank" rel="noopener noreferrer" className="text-accent-cyan hover:underline">CVE Program</a>,{' '}
            <a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener noreferrer" className="text-accent-cyan hover:underline">CISA KEV</a>.
          </p>
        </section>
      )}
    </article>
  )
}
