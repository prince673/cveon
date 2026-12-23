/**
 * Per-page Open Graph image generator. Renders a 1200×630 PNG from a flat SVG
 * template with node-sharp (palette PNG keeps files ~10–20 KB); results are
 * content-hashed and cached in .cache/seo/og so repeated builds only
 * rasterize changed pages.
 */
import crypto from 'node:crypto'
import fsp from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const WIDTH = 1200
const HEIGHT = 630

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function wrapText(text, maxChars, maxLines) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const words = clean.split(' ')
  const lines = []
  let line = ''
  for (const word of words) {
    if ((line + ' ' + word).trim().length <= maxChars) {
      line = (line + ' ' + word).trim()
    } else {
      if (line) lines.push(line)
      line = word
      if (lines.length === maxLines) break
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  if (lines.length === maxLines) {
    const consumed = lines.join(' ').length
    if (consumed < clean.length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[\s,.;:—-]+$/, '')}…`
    }
  }
  return lines
}

const BADGE_COLORS = {
  critical: { bg: '#2a1215', bd: '#f85149', fg: '#ff9c96' },
  high: { bg: '#2a1a10', bd: '#db6d28', fg: '#ffb37a' },
  medium: { bg: '#2a2210', bd: '#d29922', fg: '#f0c45c' },
  low: { bg: '#11251a', bd: '#3fb950', fg: '#7ee787' },
  kev: { bg: '#2a1215', bd: '#f85149', fg: '#ff9c96' },
  info: { bg: '#122036', bd: '#58a6ff', fg: '#8cc8ff' },
  neutral: { bg: '#1c2128', bd: '#8b949e', fg: '#c9d1d9' },
}

const FONT = 'DejaVu Sans, Arial, Helvetica, sans-serif'

export function buildOgSvg(desc) {
  const accent = desc.accent || '#58a6ff'
  const isCve = /^CVE-\d{4}-\d{4,}$/i.test(desc.title || '')
  const titleSize = isCve ? 78 : (desc.title.length > 34 ? 50 : 66)
  const titleLines = wrapText(desc.title, isCve ? 20 : 30, 2)
  const subtitleLines = wrapText(desc.subtitle, 72, 3)
  const badges = (desc.badges || []).slice(0, 4)

  const titleTop = subtitleLines.length ? 232 : 282
  const titleTspans = titleLines.map((line, i) =>
    `<tspan x="80" dy="${i === 0 ? 0 : titleSize * 1.1}">${esc(line)}</tspan>`
  ).join('')

  const subtitleTop = titleTop + titleLines.length * titleSize * 1.1 + 28
  const subtitleTspans = subtitleLines.map((line, i) =>
    `<tspan x="80" dy="${i === 0 ? 0 : 38}">${esc(line)}</tspan>`
  ).join('')

  let badgeX = 80
  const badgeSvg = badges.map(b => {
    const c = BADGE_COLORS[b.tone] || BADGE_COLORS.neutral
    const label = String(b.label || '')
    const w = Math.max(104, 36 + label.length * 13.5)
    const el = `<rect x="${badgeX}" y="508" width="${w}" height="48" rx="10" fill="${c.bg}" stroke="${c.bd}" stroke-width="2"/>` +
      `<text x="${badgeX + w / 2}" y="539" text-anchor="middle" font-family="${FONT}" font-size="21" font-weight="700" fill="${c.fg}">${esc(label)}</text>`
    badgeX += w + 14
    return el
  }).join('')

  const eyebrow = esc(desc.eyebrow || 'VULNERABILITY INTELLIGENCE')
  const footer = esc(desc.footer || '')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#0d1117"/>
  <rect x="0" y="0" width="${WIDTH}" height="8" fill="${accent}"/>
  <rect x="80" y="62" width="42" height="42" rx="10" fill="#1f6feb"/>
  <path d="M101 71l13 5v10c0 8-5.5 13.5-13 16-7.5-2.5-13-8-13-16V76l13-5z" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>
  <text x="136" y="94" font-family="${FONT}" font-size="32" font-weight="700" fill="#e6edf3">CVE<tspan fill="#58a6ff">on</tspan></text>
  <text x="1120" y="92" text-anchor="end" font-family="${FONT}" font-size="17" font-weight="600" letter-spacing="2.4" fill="#8b949e">${eyebrow}</text>
  <rect x="80" y="142" width="${WIDTH - 160}" height="1" fill="#30363d"/>
  <text x="80" y="${titleTop}" font-family="${FONT}" font-size="${titleSize}" font-weight="700" fill="#f0f6fc">${titleTspans}</text>
  <text x="80" y="${subtitleTop}" font-family="${FONT}" font-size="25" fill="#9aa7b4">${subtitleTspans}</text>
  ${badgeSvg}
  <rect x="80" y="580" width="${WIDTH - 160}" height="1" fill="#30363d"/>
  <text x="80" y="606" font-family="${FONT}" font-size="17" fill="#6e7681">${footer}</text>
  <text x="1120" y="606" text-anchor="end" font-family="${FONT}" font-size="17" fill="#6e7681">NVD · CISA KEV · FIRST EPSS · Nuclei</text>
</svg>`
}

/**
 * Rasterize one OG image (cached by SVG hash).
 * @param {{ desc: object, cacheDir: string, outFile: string }} args
 */
export async function generateOgImage({ desc, cacheDir, outFile }) {
  const svg = buildOgSvg(desc)
  const hash = crypto.createHash('sha1').update(svg).digest('hex').slice(0, 16)
  await fsp.mkdir(cacheDir, { recursive: true })
  const cacheFile = path.join(cacheDir, `${hash}.png`)
  let png
  try {
    png = await fsp.readFile(cacheFile)
  } catch {
    png = await sharp(Buffer.from(svg))
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toBuffer()
    await fsp.writeFile(cacheFile, png)
  }
  await fsp.mkdir(path.dirname(outFile), { recursive: true })
  await fsp.writeFile(outFile, png)
  return hash
}
