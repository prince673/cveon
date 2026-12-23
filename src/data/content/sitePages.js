/**
 * Trust / E-E-A-T pages. Each entry becomes its own static page with unique
 * metadata, about/methodology/privacy/disclaimer JSON-LD and rich internal
 * links. Content is shared by the client and the SSR build.
 */

export const SITE_PAGES = {
  about: {
    slug: 'about',
    path: '/about/',
    title: 'About CVEon',
    metaTitle: 'About CVEon — Privacy-First Vulnerability Intelligence',
    description: 'CVEon is a free, browser-side CVE intelligence tool: NVD, CISA KEV, FIRST EPSS and Nuclei detection data turned into transparent risk scores and authorized-use guides with no tracking or accounts.',
    intro: 'CVEon is a free, independent vulnerability intelligence tool built for security engineers, defenders and researchers. It combines public vulnerability data into one readable view — with transparent scoring and no hidden collection.',
    sections: [
      {
        heading: 'What CVEon does',
        paragraphs: [
          'CVEon aggregates public records for a CVE from the NIST National Vulnerability Database (NVD), CIRCL, the CISA Known Exploited Vulnerabilities (KEV) catalog and FIRST EPSS, then adds a deterministic, explainable risk score, an authorized-use testing guide and static detection verification against the ProjectDiscovery Nuclei template index.',
          'Every publicly indexed CVE page on this site is generated from a build-time snapshot so the information is present without JavaScript, while interactive lookups still run live in your browser.',
        ],
      },
      {
        heading: 'What CVEon is not',
        paragraphs: [
          'CVEon is not a scanner, not an exploit service and not a substitute for vendor advisories. It never executes anything against a target and it is not affiliated with NIST, CISA, FIRST, MITRE or ProjectDiscovery.',
          'Nothing on the site is a guarantee of safety or exploitability. Always verify remediation against the vendor advisory before acting.',
        ],
      },
      {
        heading: 'Data sources and attribution',
        paragraphs: [
          'Public feeds are used without API keys and are credited to their maintainers: NVD (NIST), CISA KEV, FIRST EPSS, the CVE Program (MITRE) and ProjectDiscovery Nuclei templates. See the Methodology page for how each source contributes to a CVE page.',
        ],
      },
      {
        heading: 'Privacy by architecture',
        paragraphs: [
          'There are no accounts, no cookies, no analytics and no server-side database. The site is a static bundle plus public intelligence feeds queried directly by your browser. Read the Privacy page for the full model.',
        ],
      },
    ],
    links: [
      { label: 'Risk scoring methodology', path: '/methodology/' },
      { label: 'Privacy model', path: '/privacy/' },
      { label: 'Authorized-use disclaimer', path: '/disclaimer/' },
      { label: 'Browse the CVE directory', path: '/cve/' },
    ],
  },
  methodology: {
    slug: 'methodology',
    path: '/methodology/',
    title: 'Risk Scoring Methodology',
    metaTitle: 'Risk Scoring Methodology — How CVEon Scores CVEs',
    description: 'How CVEon builds each CVE page and computes its transparent 0–100 risk score from CVSS, FIRST EPSS, CISA KEV, exploit availability and disclosure age.',
    intro: 'Every CVE page on CVEon is assembled from public data by a documented, deterministic pipeline. Nothing is hidden: the signals, weights and quality gate are listed here.',
    sections: [
      {
        heading: 'Where the data comes from',
        bullets: [
          'NVD 2.0 data feeds (per year) — description, CVSS metrics, CWE weaknesses, CPE configurations and references.',
          'CISA KEV catalog — confirmed in-the-wild exploitation, required actions and due dates.',
          'FIRST EPSS bulk scores — daily exploitation probability and percentile.',
          'ProjectDiscovery Nuclei template index — CVE-specific detection template metadata (name, severity, path).',
          'CIRCL CVE API — fallback for live lookups when NVD is rate-limited.',
        ],
      },
      {
        heading: 'The 0–100 risk score',
        paragraphs: [
          'The score is the sum of five signal contributions, each capped at its weight. The CVE page shows the exact points contributed by every signal and the plain-language reasons behind the result.',
        ],
        bullets: [
          'CVSS severity — 25 points.',
          'EPSS exploitation probability — 20 points.',
          'CISA KEV membership (with recency bonus) — 25 points.',
          'Public exploit availability — 15 points.',
          'Temporal maturity / disclosure window — 15 points.',
        ],
      },
      {
        heading: 'Priority bands',
        bullets: [
          'P1 (80–100) — remediate immediately.',
          'P2 (60–79) — remediate urgently this cycle.',
          'P3 (35–59) — standard patch cycle.',
          'P4 (<35) — monitor.',
        ],
      },
      {
        heading: 'Quality gate for indexed pages',
        paragraphs: [
          'Programmatic pages are only indexed when the snapshot has a meaningful description, at least three independent signals (CVSS, CWE, products, KEV, EPSS, Nuclei) and either a CVSS score or KEV membership. Pages that fail the gate are kept with noindex,follow for users, never submitted in the sitemap.',
        ],
      },
      {
        heading: 'Detection verification',
        paragraphs: [
          'Detection steps are checked statically for quoting and safety, product/CVE identity and expected signal, and against the indexed Nuclei template. No command is ever executed by CVEon. Steps are labelled Template, Static or Class-level according to the evidence available.',
        ],
      },
      {
        heading: 'Freshness',
        paragraphs: [
          'The static snapshot and pages are rebuilt on a schedule by CI, refreshing EPSS scores, KEV additions and CVE metadata. Each page shows when it was generated; live lookups in the browser query the public feeds directly.',
        ],
      },
    ],
    links: [
      { label: 'About CVEon', path: '/about/' },
      { label: 'CVSS vs EPSS guide', path: '/guides/cvss-vs-epss/' },
      { label: 'CISA KEV guide', path: '/guides/what-is-cisa-kev/' },
      { label: 'CVE directory', path: '/cve/' },
    ],
  },
  privacy: {
    slug: 'privacy',
    path: '/privacy/',
    title: 'Privacy Model',
    metaTitle: 'Privacy — No Tracking, No Accounts, No Storage | CVEon',
    description: 'CVEon is stateless and private by architecture: no accounts, no cookies, no analytics, no third-party trackers and no server-side storage of what you search.',
    intro: 'CVEon is intentionally stateless. There is no backend application, no database, no cache and no account system. Public CVE lookups execute in your browser against public feeds.',
    sections: [
      {
        heading: 'What is not collected',
        bullets: [
          'No accounts, sign-ups or email addresses.',
          'No cookies, analytics, pixels or third-party trackers.',
          'No server-side logging of which CVE you searched for (the site is a static file host).',
          'No third-party CDN fonts or scripts — the page loads only its own bundle.',
        ],
      },
      {
        heading: 'What is stored in your browser',
        paragraphs: [
          'A single sessionStorage flag records that you acknowledged the usage disclaimer; it disappears when the tab closes. One localStorage entry holds opaque hashes of the guide commands you starred — never command text, targets or identifiers. Recent searches and pins live in memory only and vanish on reload.',
        ],
      },
      {
        heading: 'Network requests',
        paragraphs: [
          'Live lookups contact public feeds directly from your browser: NVD, CIRCL, FIRST EPSS, CISA KEV (via the cisagov mirror) and GitHub search. Those requests carry no CVEon identifier, API key or account. The static site itself is served by GitHub Pages, which may keep standard access logs under its own policy.',
        ],
      },
      {
        heading: 'Hosting and search engines',
        paragraphs: [
          'Pages indexed by search engines are the static HTML generated at build time from public vulnerability data. Google Search Console is used only by the site operator to see aggregate indexing performance — it is not embedded in the page and sets no cookie for visitors.',
        ],
      },
    ],
    links: [
      { label: 'About CVEon', path: '/about/' },
      { label: 'Methodology', path: '/methodology/' },
      { label: 'Authorized-use disclaimer', path: '/disclaimer/' },
    ],
  },
  disclaimer: {
    slug: 'disclaimer',
    path: '/disclaimer/',
    title: 'Authorized-Use Disclaimer',
    metaTitle: 'Authorized Use Disclaimer | CVEon',
    description: 'CVEon is provided for authorized security research, vulnerability assessment and education. Testing systems without explicit permission is illegal.',
    intro: 'CVEon is provided strictly for authorized security research, vulnerability assessment, defensive verification and education. By using the site you agree to the terms below.',
    sections: [
      {
        heading: 'Authorized use only',
        paragraphs: [
          'Only test systems you own or have explicit written permission to test. Unauthorized access to computer systems is illegal under laws including the Computer Fraud and Abuse Act (CFAA) and the Computer Misuse Act. Exploitation guides use placeholder targets and must never be run against systems you do not control.',
        ],
      },
      {
        heading: 'Educational content and detection steps',
        paragraphs: [
          'Guides describe testing methodology for defensive verification and remediation validation. CVEon never executes commands against a target and does not provide operational attack tooling. Detection steps are verified statically and labelled by how specific they are.',
        ],
      },
      {
        heading: 'No warranty',
        paragraphs: [
          'Data is aggregated from public sources (NVD, CISA, FIRST, MITRE, ProjectDiscovery) and may be incomplete, delayed or inaccurate. CVEon is provided "as is" without warranty of any kind. Always confirm remediation details against the vendor advisory. The operators assume no liability for misuse or for decisions made based on this data.',
        ],
      },
      {
        heading: 'Not affiliated',
        paragraphs: [
          'CVEon is an independent project and is not affiliated with or endorsed by NIST, CISA, FIRST, MITRE, ProjectDiscovery or any vendor mentioned on the site.',
        ],
      },
    ],
    links: [
      { label: 'About CVEon', path: '/about/' },
      { label: 'Privacy model', path: '/privacy/' },
      { label: 'Methodology', path: '/methodology/' },
    ],
  },
}
