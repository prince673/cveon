/**
 * Explanatory, crawlable content for the tool pages (/batch/ and /compare/).
 * Keeping real guidance on these pages avoids thin-content indexation while
 * giving visitors context on how the tools work.
 */
export const TOOL_CONTENT = {
  batch: {
    heading: 'Batch CVE analysis and triage',
    intro: 'Paste a list of CVE IDs to score and prioritize a vulnerability scan export in one pass. Each result combines CVSS severity, FIRST EPSS probability, CISA KEV status and CVEon\'s contextual risk score, and can be exported to CSV for a ticket or report.',
    sections: [
      {
        heading: 'What batch analysis does',
        paragraphs: [
          'Batch analysis takes a newline- or comma-separated list of CVE IDs, looks each one up in the public vulnerability feeds from your browser, and returns a sortable summary table with CVSS score, EPSS probability, CISA KEV status, risk score and P1–P4 priority. Lookups are paced client-side so the anonymous public feed limits are respected, and the list is never uploaded or stored on a server.',
        ],
      },
      {
        heading: 'How to triage a list',
        bullets: [
          'Paste CVE IDs from a scanner export, one per line or comma-separated.',
          'Wait for the paced lookups to finish — the status column shows progress per CVE.',
          'Sort by risk score or priority instead of raw CVSS: a CISA KEV entry outranks an unexploited high-CVSS finding.',
          'Export the prioritized list to CSV and attach it to the remediation ticket.',
        ],
      },
      {
        heading: 'Limits and good practice',
        paragraphs: [
          'The public NVD, CIRCL, EPSS and KEV feeds are anonymous and rate-limited, so very large lists take longer and may pause between batches. The results reflect public threat context only — layer asset criticality and network exposure on top before deciding remediation order. For deeper analysis, open any CVE ID from the list for its full static CVE page with affected versions, detection steps and remediation guidance.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is there a limit to how many CVEs I can analyze in batch?',
        a: 'The tool paces requests to stay within public feed rate limits. Large lists work but take longer; the status column shows progress for each CVE.',
      },
      {
        q: 'Is my CVE list stored anywhere?',
        a: 'No. Batch lookups run entirely in your browser, results live in memory, and the list is never uploaded or persisted by CVEon.',
      },
      {
        q: 'Can I export the batch results?',
        a: 'Yes. Use the export action to download the prioritized results as a CSV file for your ticketing system or report.',
      },
    ],
  },
  compare: {
    heading: 'Compare CVEs side by side',
    intro: 'Compare up to three CVE IDs on CVSS severity, FIRST EPSS probability, CISA KEV status, exploit availability and CVEon\'s contextual risk score. The comparison highlights which finding is more dangerous cell by cell, making it easier to justify remediation order in a change review.',
    sections: [
      {
        heading: 'What the comparison shows',
        paragraphs: [
          'The compare view lines up two or three CVEs and marks the riskier value in each row with a delta chip. It combines the intrinsic severity of CVSS with exploitation likelihood from EPSS, confirmed exploitation from CISA KEV, public exploit evidence and disclosure maturity, so two CVEs with the same CVSS can be ranked differently.',
        ],
      },
      {
        heading: 'When to use it',
        bullets: [
          'Two findings compete for the same maintenance window — compare them before deciding which goes first.',
          'A vendor rates a vulnerability high but EPSS and KEV tell a different story.',
          'You need a concise, evidence-backed justification for a change-approval or risk-acceptance discussion.',
        ],
      },
      {
        heading: 'From comparison to action',
        paragraphs: [
          'Open any CVE in the comparison for its full analysis page with affected product ranges, KEV required actions, detection steps and class-level remediation guidance. Read the risk scoring methodology to see how every signal contributes to the 0–100 score and P1–P4 priority.',
        ],
      },
    ],
    faqs: [
      {
        q: 'How many CVEs can I compare at once?',
        a: 'The comparison view supports up to three CVE IDs side by side so the table stays readable on desktop and mobile.',
      },
      {
        q: 'Why do the CVSS and risk rankings differ?',
        a: 'CVSS measures severity if exploited, while the CVEon risk score also weighs EPSS exploitation probability, CISA KEV membership, public exploits and disclosure recency.',
      },
      {
        q: 'Is the compared data stored?',
        a: 'No. Lookups run in your browser against public feeds and nothing is uploaded, stored or shared.',
      },
    ],
  },
}
