#!/usr/bin/env node
/**
 * Refresh the build-time CVE snapshot on demand:
 *   npm run data:seo
 * Downloads/refreshes raw NVD annual feeds, CISA KEV, FIRST EPSS and rebuilds
 * .cache/seo/snapshot.json from the local Nuclei index.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSnapshot } from './lib/snapshot.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..', '..')

const snapshot = await buildSnapshot({ root, forceSnapshot: true, forceRaw: process.env.SEO_FORCE_RAW === '1' })
console.log(`[seo:snapshot] done: ${snapshot.stats.indexable} indexable / ${snapshot.stats.total} total CVE records`)
