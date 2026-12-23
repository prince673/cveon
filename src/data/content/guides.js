/**
 * Editorial guides — hand-written pillar content for topical authority and
 * long-tail search traffic. Each guide is rendered to its own static page
 * (/guides/<slug>/) with unique metadata and Article + FAQPage JSON-LD.
 */

export const GUIDES = [
  {
    slug: 'cvss-vs-epss',
    title: 'CVSS vs EPSS: Severity Is Not the Same as Risk',
    description: 'Understand the difference between CVSS severity scores and FIRST EPSS exploitation probability, and how to combine them when prioritizing vulnerabilities.',
    updated: '2026-12-10',
    readingMinutes: 6,
    category: 'Fundamentals',
    sections: [
      {
        heading: 'Two different questions',
        paragraphs: [
          'CVSS answers "how bad would this vulnerability be if it were exploited?" FIRST EPSS answers "how likely is it to be exploited in the next 30 days?" Treating either number as a complete risk score leads to misprioritization: a CVSS 9.8 in a product nobody targets may matter less than a CVSS 7.5 that is being mass-scanned right now.',
          'CVSS is published by the vendor or NVD as a base score (0–10) built from attack vector, complexity, privileges required, user interaction and impact. EPSS is a live probability (0–1) produced by FIRST from observed exploitation signals, updated daily for every CVE.',
        ],
      },
      {
        heading: 'What CVSS is good at',
        paragraphs: [
          'CVSS is stable, comparable and covers every CVE. It is the right first filter: critical (9.0–10.0), high (7.0–8.9), medium (4.0–6.9) and low (0.1–3.9). Its weakness is that it says nothing about whether anyone is actually attacking the vulnerability.',
        ],
        bullets: [
          'Use CVSS to sort large vulnerability inventories into severity buckets.',
          'Read the vector string — a network-reachable, no-authentication CVSS 8.0 is often more urgent than a local CVSS 8.0.',
          'Remember that CVSS 4.0, 3.1, 3.0 and 2.0 scores are not directly comparable; prefer the newest version available.',
        ],
      },
      {
        heading: 'What EPSS adds',
        paragraphs: [
          'EPSS estimates the probability that exploitation activity will be observed within 30 days, plus a percentile that ranks a CVE against all scored vulnerabilities. An EPSS score of 0.94 is a strong signal that attackers are actively working on it; a score of 0.002 means the vulnerability is unlikely to be targeted at scale, even if its CVSS is high.',
          'Because EPSS changes daily, it is a freshness signal as well: a CVE whose EPSS is climbing is becoming more interesting to attackers.',
        ],
      },
      {
        heading: 'Combining them (and the KEV tie-breaker)',
        paragraphs: [
          'A practical triage order is: (1) CISA KEV membership — confirmed in-the-wild exploitation; (2) EPSS score and trend; (3) CVSS severity and vector; (4) asset exposure and business impact. On CVEon each CVE page places these side by side and turns them into a contextual 0–100 risk score (P1–P4) with a plain-language reason list.',
        ],
        bullets: [
          'KEV + any EPSS → treat as P1/P2 and patch out of cycle.',
          'High CVSS + low EPSS + internet-facing → plan patch in the current cycle.',
          'High CVSS + low EPSS + isolated internal asset → normal patch cycle with monitoring.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is EPSS better than CVSS?',
        a: 'No — they measure different things. CVSS measures severity of impact; EPSS measures the probability of exploitation. Use CVSS for severity and EPSS for likelihood, then let KEV membership override both when a CVE is confirmed exploited.',
      },
      {
        q: 'How often does EPSS change?',
        a: 'FIRST publishes updated EPSS scores daily. A rising score is a useful early warning signal even for older CVEs.',
      },
    ],
    related: ['what-is-cisa-kev', 'how-to-tell-if-a-cve-is-exploited', 'cve-risk-prioritization'],
  },
  {
    slug: 'what-is-cisa-kev',
    title: 'What Is the CISA KEV Catalog and How Should You Use It?',
    description: 'A practical guide to the CISA Known Exploited Vulnerabilities catalog: what membership means, required actions, due dates and how to work it into remediation.',
    updated: '2026-12-10',
    readingMinutes: 5,
    category: 'Fundamentals',
    sections: [
      {
        heading: 'What the KEV catalog is',
        paragraphs: [
          'The U.S. Cybersecurity and Infrastructure Security Agency (CISA) maintains the Known Exploited Vulnerabilities (KEV) catalog: a list of CVEs for which there is reliable evidence of exploitation in the wild. Each entry carries the vendor and product, a short description, the date it was added, a remediation due date and the required action for U.S. federal agencies.',
          'KEV is not a severity list. A CVE can enter KEV with a moderate CVSS score if attackers are using it. That is exactly why it is such a strong prioritization signal.',
        ],
      },
      {
        heading: 'How to read a KEV entry',
        bullets: [
          'date_added — when CISA confirmed exploitation; recent additions deserve immediate attention.',
          'due_date — the remediation deadline CISA sets for federal agencies; it is a sensible urgency marker for everyone else too.',
          'required_action — usually "apply updates per vendor instructions" or a specific mitigation.',
          'known_ransomware_campaign_use — marks CVEs observed in ransomware operations; these are the highest priority.',
          'short_description — a one-line plain-language summary of the flaw.',
        ],
      },
      {
        heading: 'Using KEV in a remediation workflow',
        paragraphs: [
          'Start every cycle by intersecting your asset inventory with the KEV catalog. Every match should be either patched, mitigated or formally accepted as risk with a documented compensating control. Newly added KEV entries should trigger a notification so you can react within hours, not at the next monthly scan.',
          'The CVEon KEV page lists the catalog newest-first, and every KEV entry links to a CVE analysis page that adds CVSS context, EPSS probability, affected versions, detection steps and remediation guidance.',
        ],
      },
      {
        heading: 'Limits of KEV',
        paragraphs: [
          'KEV is curated and therefore incomplete: absence from KEV does not mean a vulnerability is unexploited. Combine it with EPSS and public exploit evidence. Conversely, a KEV entry for a product you do not run is not an incident — always check exposure first.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does KEV mean a vulnerability is being exploited right now?',
        a: 'It means CISA has reliable evidence that the vulnerability has been exploited in the wild. It does not guarantee every target is currently under attack, but it is a strong signal to patch out of cycle.',
      },
      {
        q: 'How often is the KEV catalog updated?',
        a: 'CISA adds entries as new exploitation evidence appears, typically several times per month. CVEon rebuilds its snapshot on a schedule so the KEV page and CVE pages stay fresh.',
      },
    ],
    related: ['cvss-vs-epss', 'cve-remediation-workflow', 'how-to-tell-if-a-cve-is-exploited'],
  },
  {
    slug: 'how-to-tell-if-a-cve-is-exploited',
    title: 'How to Tell If a CVE Is Exploited in the Wild',
    description: 'Signals that show whether a CVE has public exploits or active exploitation: CISA KEV, EPSS, public PoC repositories and Nuclei detection templates.',
    updated: '2026-12-10',
    readingMinutes: 6,
    category: 'Threat intelligence',
    sections: [
      {
        heading: 'Four independent signals',
        paragraphs: [
          'No single feed tells the whole story. Analysts typically look at four signals together, ordered from strongest to weakest evidence of real-world exploitation.',
        ],
        bullets: [
          'CISA KEV — confirmed exploitation reported to CISA. The strongest single signal.',
          'Public exploit code — proof-of-concept repositories and exploit databases show that weaponization is feasible. Popular repositories (high star counts) often precede mass scanning.',
          'EPSS — a statistical probability based on observed activity, updated daily. A high or rapidly rising score suggests exploitation is likely or already happening.',
          'Nuclei templates — community-maintained detection templates. Their existence shows defenders and attackers have already catalogued how to probe for the flaw.',
        ],
      },
      {
        heading: 'Reading the signals together',
        paragraphs: [
          'A CVE in KEV with ransomware use and a 0.9 EPSS is an emergency. A CVE with a public PoC and a rising but still low EPSS is a watch item. A CVE that is only in KEV but relates to a product you do not own is not urgent for you.',
          'CVEon computes a contextual risk score that combines CVSS, EPSS, KEV status, exploit availability and disclosure age, and explains every contribution so the number is auditable rather than a black box.',
        ],
      },
      {
        heading: 'Where to check',
        paragraphs: [
          'Every CVE page on CVEon lists KEV membership and dates, EPSS probability and percentile, indexed Nuclei template availability, affected products and versions, and remediation. Internal links jump to other recently exploited CVEs in the same class or product family.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does a public exploit mean I will be attacked?',
        a: 'Not automatically, but a public proof-of-concept lowers the barrier for attackers and often precedes scanning and exploitation attempts. Treat a public exploit plus an internet-facing asset as high priority.',
      },
      {
        q: 'Why is a CVE not in KEV even though a PoC exists?',
        a: 'KEV requires reliable evidence of exploitation in the wild, not just public exploit code. Many CVEs with PoCs never make it into KEV.',
      },
    ],
    related: ['what-is-cisa-kev', 'cvss-vs-epss', 'nuclei-template-detection-verification'],
  },
  {
    slug: 'cve-remediation-workflow',
    title: 'A Practical CVE Remediation Workflow',
    description: 'An end-to-end remediation workflow for vulnerability management teams: inventory, triage, patch, mitigate, verify and document, with clear prioritization gates.',
    updated: '2026-12-10',
    readingMinutes: 7,
    category: 'Remediation',
    sections: [
      {
        heading: '1. Inventory and exposure',
        paragraphs: [
          'You cannot remediate what you do not know about. Start from a current asset inventory with product versions, and record exposure (internet-facing, internal, isolated). The same CVE has a different urgency on an internet-facing gateway than on an offline lab host.',
        ],
      },
      {
        heading: '2. Triage with evidence',
        paragraphs: [
          'Sort every relevant CVE by confirmed exploitation first (CISA KEV), then by exploitation likelihood (EPSS) and severity (CVSS). Look at affected version ranges precisely — NVD configurations list CPE ranges, and CVEon shows them in plain language so you can confirm whether your version is in scope.',
        ],
        steps: [
          'Is it in CISA KEV? If yes, treat as out-of-cycle unless the asset is confirmed unaffected.',
          'Does the affected version range match any of your assets?',
          'What is the EPSS score and is it rising?',
          'Is there a public exploit or a detection template?',
          'What is the business criticality of the asset?',
        ],
      },
      {
        heading: '3. Fix or mitigate',
        paragraphs: [
          'Apply the vendor patch where possible. When a patch is unavailable or cannot be deployed immediately, apply compensating controls: disable the vulnerable feature, restrict network access, enforce authentication, or add WAF/IPS rules based on the vulnerability class. KEV entries often include a required action that is a good starting point.',
        ],
      },
      {
        heading: '4. Verify and document',
        paragraphs: [
          'Verification closes the loop: confirm the patched version, re-run detection checks where safe and authorized, and record evidence. Use CVEon detection steps only in environments you own or are explicitly authorized to test — the guides are written for authorized assessment and never execute anything themselves.',
        ],
      },
    ],
    faqs: [
      {
        q: 'How quickly must a KEV vulnerability be patched?',
        a: 'CISA sets a remediation due date for U.S. federal agencies (often 2–3 weeks from addition). Most organizations treat KEV entries as out-of-cycle patches and aim to remediate internet-facing assets within days.',
      },
      {
        q: 'What if I cannot patch a KEV vulnerability?',
        a: 'Apply a documented compensating control such as isolating the service, disabling the affected feature, or blocking exploit paths, then document the residual risk and the patch plan.',
      },
    ],
    related: ['what-is-cisa-kev', 'cve-risk-prioritization', 'batch-cve-triage'],
  },
  {
    slug: 'cve-risk-prioritization',
    title: 'How CVEon Scores Risk: P1–P4 Explained',
    description: 'How CVEon turns CVSS, EPSS, CISA KEV, exploit availability and disclosure age into a transparent 0–100 risk score with P1–P4 priorities.',
    updated: '2026-12-10',
    readingMinutes: 5,
    category: 'Methodology',
    sections: [
      {
        heading: 'Why a contextual score',
        paragraphs: [
          'CVSS alone is a severity measure, not a to-do list. CVEon combines five signals — CVSS severity, EPSS probability, CISA KEV membership and recency, public exploit availability and temporal maturity — into a single 0–100 score, then maps it to a priority.',
        ],
      },
      {
        heading: 'The five signals and weights',
        bullets: [
          'CVSS (25 points) — intrinsic severity of the flaw.',
          'EPSS (20 points) — probability of exploitation activity within 30 days.',
          'CISA KEV (25 points) — confirmed in-the-wild exploitation, with extra weight for recent additions.',
          'Public exploits (15 points) — available exploit code; wider validation scores higher.',
          'Temporal maturity (15 points) — newer disclosures carry more risk during the initial exploitation window.',
        ],
      },
      {
        heading: 'Priority bands',
        bullets: [
          'P1 — score 80–100: remediate immediately, apply mitigating controls without delay.',
          'P2 — score 60–79: remediate urgently within the current security cycle.',
          'P3 — score 35–59: remediate in the standard patch cycle.',
          'P4 — score below 35: monitor for changes in exploitation status or trend.',
        ],
      },
      {
        heading: 'Auditability',
        paragraphs: [
          'Each CVE page lists the exact point contribution of every signal and the reasons that drove the score, plus the recommendation for that priority. The engine runs entirely in your browser on public data — no black-box backend, no hidden inputs.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is the CVEon risk score a replacement for CVSS?',
        a: 'No. It supplements CVSS with exploitation likelihood and confirmed-exploitation signals so you can prioritize remediation, while the underlying CVSS score is always shown separately.',
      },
      {
        q: 'Does the score account for my environment?',
        a: 'The score reflects public threat context. Asset criticality and network exposure are environment-specific and should be layered on top when you plan remediation.',
      },
    ],
    related: ['cvss-vs-epss', 'cve-remediation-workflow', 'how-to-tell-if-a-cve-is-exploited'],
  },
  {
    slug: 'nuclei-template-detection-verification',
    title: 'Nuclei Templates and Static Detection Verification',
    description: 'How CVEon matches 4,956 CVE IDs against the ProjectDiscovery Nuclei template index and statically verifies detection steps without executing anything.',
    updated: '2026-12-10',
    readingMinutes: 5,
    category: 'Detection',
    sections: [
      {
        heading: 'Why templates matter',
        paragraphs: [
          'ProjectDiscovery Nuclei is a widely used template-based scanner. A CVE-specific template encodes how to probe for a vulnerability safely and is maintained by the community. Its existence is evidence that a known, tested detection method is available for that CVE.',
          'CVEon bundles a build-time index of 4,956 CVE template records from the public nuclei-templates catalog — name, severity and path — split by year so a CVE page loads only the chunk it needs.',
        ],
      },
      {
        heading: 'Static verification, not execution',
        paragraphs: [
          'CVEon never runs a command against a target. Detection steps are verified statically: quoting and shell safety, whether the command references the CVE or affected product, and whether it invokes the known Nuclei template when one exists. Each step is labelled Template, Static or Class-level so you know how specific it is.',
          'Template — the step runs the indexed Nuclei template for this exact CVE. Static — the step names the CVE or affected product and passes safety checks. Class-level — the step is derived from the vulnerability class (CWE) and should be adapted.',
        ],
      },
      {
        heading: 'Using guide commands safely',
        paragraphs: [
          'Commands use placeholder targets. Fill test values only for systems you own or have written permission to test, and prefer lab replicas. The CVEon guide stars and votes stay in your browser; nothing is transmitted or stored on a server.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does CVEon run Nuclei scans for me?',
        a: 'No. CVEon only shows the command and template metadata; nothing is executed in your browser or on a server.',
      },
      {
        q: 'Where do the Nuclei template records come from?',
        a: 'From the public ProjectDiscovery nuclei-templates repository. The index is regenerated at build time and includes the CVE ID, template name, severity and file path.',
      },
    ],
    related: ['how-to-tell-if-a-cve-is-exploited', 'cve-remediation-workflow', 'cvss-vs-epss'],
  },
  {
    slug: 'batch-cve-triage',
    title: 'How to Triage CVE Lists in Batch',
    description: 'Use batch analysis and side-by-side comparison to triage vulnerability scan exports quickly: paste CVE IDs, score them, export CSV and compare the riskiest findings.',
    updated: '2026-12-10',
    readingMinutes: 4,
    category: 'Workflows',
    sections: [
      {
        heading: 'From scan export to prioritized list',
        paragraphs: [
          'Vulnerability scanners often export hundreds of CVE IDs without context. CVEon batch analysis accepts a list of CVE IDs, looks each one up in the public feeds, computes the contextual risk score and returns a sortable table with CVSS, EPSS, KEV status, risk score and priority. Results can be exported to CSV for a ticket or report.',
          'Batch requests are paced client-side so the public feeds are not overwhelmed, and the lookup runs entirely in your browser — no list is uploaded anywhere.',
        ],
      },
      {
        heading: 'When to compare side by side',
        paragraphs: [
          'When two or three CVEs compete for the same remediation window, the compare view lines up CVSS, EPSS, KEV status, exploit counts and risk scores, highlighting which one is more dangerous cell by cell. This is useful for change-approval discussions where you need to justify the order.',
        ],
        bullets: [
          'Paste scan exports and sort by risk score rather than raw CVSS.',
          'Export the prioritized list to CSV for your ticketing system.',
          'Use compare to defend the remediation order in change review.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is there a limit to how many CVEs I can analyze in batch?',
        a: 'The tool paces requests to stay within public feed rate limits. Large lists work but take longer; the status column shows progress per CVE.',
      },
      {
        q: 'Is my CVE list stored anywhere?',
        a: 'No. Batch lookups happen in your browser and the list is never uploaded or persisted by CVEon.',
      },
    ],
    related: ['cve-risk-prioritization', 'cve-remediation-workflow', 'cvss-vs-epss'],
  },
  {
    slug: 'cve-glossary',
    title: 'CVE Glossary: CVSS, EPSS, KEV, CWE, CPE and More',
    description: 'Plain-language definitions of the core vulnerability terms used on CVEon and in vulnerability management: CVE, CVSS, CWE, CPE, EPSS, KEV, PoC and Nuclei.',
    updated: '2026-12-10',
    readingMinutes: 5,
    category: 'Reference',
    sections: [
      {
        heading: 'Core identifiers',
        bullets: [
          'CVE — Common Vulnerabilities and Exposures. A unique ID (CVE-YYYY-NNNN) assigned to a publicly disclosed vulnerability.',
          'CWE — Common Weakness Enumeration. The class of weakness behind a CVE, such as CWE-79 (cross-site scripting) or CWE-89 (SQL injection).',
          'CPE — Common Platform Enumeration. A structured vendor:product:version string identifying affected software.',
        ],
      },
      {
        heading: 'Scoring and exploitation',
        bullets: [
          'CVSS — Common Vulnerability Scoring System. A 0–10 base severity score with a vector string describing attack conditions and impact.',
          'EPSS — Exploit Prediction Scoring System. A daily probability (0–1) and percentile estimating 30-day exploitation likelihood.',
          'KEV — Known Exploited Vulnerabilities catalog maintained by CISA. Lists CVEs with confirmed in-the-wild exploitation.',
          'PoC — Proof of Concept. Public exploit or demonstration code showing how a flaw can be triggered.',
        ],
      },
      {
        heading: 'Detection and reporting',
        bullets: [
          'Nuclei — a template-based vulnerability scanner maintained by ProjectDiscovery; templates describe how to check for a specific CVE.',
          'Advisory — the vendor or NVD write-up with affected versions and the fix.',
          'Triage — ranking and assigning findings by real risk and business impact.',
          'Mitigation — a workaround or compensating control when patching is not immediately possible.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What is the difference between CVE and CWE?',
        a: 'CVE identifies one specific vulnerability instance; CWE identifies the class of weakness that caused it. Many CVEs can share one CWE.',
      },
      {
        q: 'What does a CVSS vector like AV:N/AC:L mean?',
        a: 'It describes the conditions needed to exploit the flaw: attack vector (network, adjacent, local, physical), attack complexity, privileges required, user interaction, scope and impact on confidentiality, integrity and availability.',
      },
    ],
    related: ['cvss-vs-epss', 'what-is-cisa-kev', 'how-to-read-a-cve-record'],
  },
  {
    slug: 'how-to-read-a-cve-record',
    title: 'How to Read a CVE Record (and the NVD Entry)',
    description: 'A walkthrough of the fields in a CVE record and NVD entry: description, CVSS metrics, CWE, CPE configurations, references and dates.',
    updated: '2026-12-10',
    readingMinutes: 6,
    category: 'Reference',
    sections: [
      {
        heading: 'Description and dates',
        paragraphs: [
          'The description is the vendor or CNA summary of the flaw. Published date tells you when it became public; last-modified date shows when the record — often its CVSS or affected versions — was updated. Rejected records should be ignored.',
        ],
      },
      {
        heading: 'Metrics: CVSS versions',
        paragraphs: [
          'An NVD entry may carry CVSS 4.0, 3.1, 3.0 and 2.0 metrics from different sources (NVD and the CNA). Each has a base score, severity and vector. When versions disagree, prefer the newest version and compare the vectors: attack vector, complexity, privileges required, user interaction, scope and the three impact metrics.',
        ],
      },
      {
        heading: 'Weaknesses and configurations',
        paragraphs: [
          'The CWE field classifies the weakness. Configurations list CPE match criteria with version ranges (start/end, inclusive/exclusive) — this is where you check whether your exact version is affected. A CPE with version "*" means all versions, unless constrained by a range.',
          'CVEon turns those CPE nodes into a plain-language affected-products table and uses them to generate product-specific detection steps.',
        ],
      },
      {
        heading: 'References',
        paragraphs: [
          'References link to vendor advisories, patches, mailing-list posts and exploit databases. Vendor advisories are usually the most accurate source for fixed versions; NVD is the canonical index. Always verify critical remediation details against the vendor advisory.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Why does a CVE have multiple CVSS scores?',
        a: 'Different organizations (NVD and the CNA) can publish metrics, and CVSS versions differ. The newest version is generally preferred; compare vectors to see why scores differ.',
      },
      {
        q: 'What does NVD "Awaiting Analysis" mean?',
        a: 'The CVE is published but NVD has not finished enriching it with its own CVSS or CPE configurations. Vendor information may still be available in the references.',
      },
    ],
    related: ['cve-glossary', 'cvss-vs-epss', 'how-to-tell-if-a-cve-is-exploited'],
  },
  {
    slug: 'log4shell-lessons',
    title: 'Log4Shell (CVE-2021-44228): Lessons for Vulnerability Response',
    description: 'A case study of CVE-2021-44228 Log4Shell — why CVSS 10.0, KEV status, EPSS and a Nuclei template made it an emergency, and what teams should copy in future incidents.',
    updated: '2026-12-10',
    readingMinutes: 5,
    category: 'Case study',
    sections: [
      {
        heading: 'Why Log4Shell was different',
        paragraphs: [
          'CVE-2021-44228 is a remote code execution flaw in Apache Log4j 2 where attacker-controlled strings trigger JNDI lookups. It scored CVSS 10.0, was added to CISA KEV almost immediately, and had public exploit code and Nuclei templates within days. Its ubiquity in Java applications turned a library bug into a global incident.',
          'Every signal lined up at once: maximum severity, confirmed exploitation, near-certain EPSS and easy weaponization. That combination is the definition of a P1 emergency.',
        ],
      },
      {
        heading: 'What made response work',
        bullets: [
          'Knowing where Log4j 2 was embedded — including transitive dependencies, not just direct dependencies.',
          'Applying mitigations (disabling JNDI lookups, removing the JndiLookup class) while patching.',
          'Using detection templates to verify exposure safely before mass remediation.',
          'Tracking KEV due dates and documenting exceptions.',
        ],
      },
      {
        heading: 'Lessons for the next one',
        paragraphs: [
          'Prepare a playbook for KEV additions and high-EPSS events before they happen. Keep a software bill of materials so transitive dependencies are visible. Use severity, exploitation evidence and asset exposure together rather than waiting for a perfect answer. CVEon pages like the Log4Shell record put those signals in one view.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What was the CVSS score of Log4Shell?',
        a: 'CVE-2021-44228 scored 10.0 (Critical) with the vector AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H, reflecting network reachability, no privileges or interaction, and high impact across confidentiality, integrity and availability.',
      },
      {
        q: 'Is Log4Shell still exploitable?',
        a: 'Unpatched or unmitigated Log4j 2 instances remain exploitable. Because it is in CISA KEV, any remaining exposure should be treated as urgent.',
      },
    ],
    related: ['what-is-cisa-kev', 'cve-remediation-workflow', 'how-to-tell-if-a-cve-is-exploited'],
  },
]

export const GUIDE_BY_SLUG = Object.fromEntries(GUIDES.map(g => [g.slug, g]))

export function getGuide(slug) {
  return GUIDE_BY_SLUG[slug] || null
}
