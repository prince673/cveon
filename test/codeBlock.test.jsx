import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import CodeBlock from '../src/components/CodeBlock'
import { voteKey, resetVoteCache } from '../src/utils/commandVotes'

const STORAGE_KEY = 'cveon:command-votes:v1'

function installStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  globalThis.localStorage = {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  }
}

describe('CodeBlock star vote', () => {
  beforeEach(() => {
    installStorage()
    resetVoteCache()
  })

  afterEach(() => {
    delete globalThis.localStorage
    resetVoteCache()
  })

  it('renders an unvoted star on every command block', () => {
    const html = renderToStaticMarkup(<CodeBlock code='nmap -p 80 10.0.0.1' />)
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('Vote that this command is correct')
    expect(html).toContain('<svg')
    // Icon only — no visible label, badge or copy control in the corner.
    expect(html).not.toMatch(/>\s*Vote\s*</)
    expect(html).not.toMatch(/>\s*Correct\s*</)
    expect(html).not.toContain('needs values')
    expect(html).not.toContain('Copy')
    expect(html).not.toContain('Open ↗')
  })

  it('renders the voted state when this command was starred', () => {
    const template = 'nmap -p 80 10.0.0.1'
    installStorage({ [STORAGE_KEY]: JSON.stringify({ [voteKey(template)]: 1 }) })
    resetVoteCache()
    const html = renderToStaticMarkup(<CodeBlock code={template} />)
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('Remove your vote that this command is correct')
    expect(html).not.toMatch(/>\s*Correct\s*</)
  })

  it('keys the vote on the template, not the filled-in command', () => {
    const template = 'curl -s "[TARGET_URL]?id=1"'
    installStorage({ [STORAGE_KEY]: JSON.stringify({ [voteKey(template)]: 1 }) })
    resetVoteCache()
    const html = renderToStaticMarkup(
      <CodeBlock code='curl -s "http://10.0.0.1/?id=1"' voteTarget={template} />,
    )
    expect(html).toContain('aria-pressed="true"')
  })

  it('renders no badges for placeholders, payloads or links', () => {
    expect(renderToStaticMarkup(<CodeBlock code='curl -s "[TARGET_URL]"' kind='url' />)).not.toContain('link — fill target')
    expect(renderToStaticMarkup(<CodeBlock code='<img src=x>' kind='html' />)).not.toContain('payload')
  })
})
