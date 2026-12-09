# Detection verification

CVEon shows detection steps for a CVE. This document explains what the
"Detection code" panel and the per-step badges mean, and — just as important —
what they do not mean.

## What is checked

Verification is **static**: it reads the command text and compares it with the
CVE record and the ProjectDiscovery Nuclei template catalog. CVEon never runs a
command against a target.

### 1. Static checks (every detection step)

| Check | What it looks at |
| --- | --- |
| Quotes | Unbalanced `'` or `"` — the shell would wait for a closing quote |
| Safety | Destructive or dump-style actions (`rm -rf /`, `--os-shell`, `--dump-all`, credential dumps) are not detection |
| Tool | The first program is a recognized tool or shell keyword |
| Placeholders | `[TARGET_URL]` and friends are filled in before running |
| Product | The command names a vendor/product from the CVE's affected CPE list |
| CVE id | The command mentions the CVE it belongs to |
| Signal | The command contains a probe for an expected observable (callback, version, error, redirect, …) |

### 2. Template checks (CVEs with a Nuclei template)

The build-time index at `src/data/nuclei/<year>.json` holds every CVE template
from [projectdiscovery/nuclei-templates](https://github.com/projectdiscovery/nuclei-templates)
(id, name, severity, path), refreshed with `npm run data:nuclei`.

When a template exists, CVEon adds a dedicated step at the top of the Detection
tab:

```
nuclei -u [TARGET_URL] -id CVE-YYYY-NNNN -silent
```

and checks that:

- the template id equals the searched CVE id;
- the template lives at a path ending in `<CVE>.yaml`;
- the step actually invokes that template (by `-id` or path).

## Verdicts

| Badge | Meaning |
| --- | --- |
| **Template** | A known Nuclei detector exists for this CVE and this step runs it. Strongest evidence available without executing anything. |
| **Static** | The step is well formed, safe, and names this CVE's product or CVE id, but no Nuclei template exists. |
| **Class-level** | The step is a generic vulnerability-class probe (e.g. a plain SQLi check). It is useful, but it is **not verified for this CVE**. |
| **Failed** | A hard failure: broken quoting, a destructive action, or a template/CVE mismatch. |

A green check is never shown for "syntax looks fine" alone.

## What this cannot tell you

- Whether the command actually detects the vulnerability on a target.
- Whether the target runs the affected version.
- Whether a firewall, WAF or custom build changes the result.
- Whether the Nuclei template itself is correct or current (it is a
  community-maintained detector, not a lab result).

The only way to answer those is to run the detection against a vulnerable and a
patched instance (a lab verifier). That is intentionally out of scope for the
current static build; see the ADR discussion in the project history.

## Data refresh and CI

```bash
npm run data:nuclei        # refresh the template index from GitHub
npm run check:detections   # validate index integrity + detection-step safety
```

`check:detections` runs in the deploy workflow. It fails the build if the index
is malformed, the count no longer matches `meta.json`, or a Detection-tab
command fails a hard syntax/safety check.
