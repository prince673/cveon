import { useState } from 'react'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash'
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python'
import html from 'react-syntax-highlighter/dist/esm/languages/prism/markup'
import { isOpenableUrl } from '../utils/commandType'

SyntaxHighlighter.registerLanguage('bash', bash)
SyntaxHighlighter.registerLanguage('python', python)
SyntaxHighlighter.registerLanguage('html', html)

// GitHub-dark-inspired syntax theme
const darkTheme = {
  'code[class*="language-"]': {
    color: '#c9d1d9',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: '0.8rem',
    lineHeight: '1.6',
    whiteSpace: 'pre',
  },
  'token.comment':    { color: '#8b949e', fontStyle: 'italic' },
  'token.keyword':    { color: '#ff7b72' },
  'token.string':     { color: '#a5d6ff' },
  'token.number':     { color: '#79c0ff' },
  'token.operator':   { color: '#ff7b72' },
  'token.function':   { color: '#d2a8ff' },
  'token.punctuation':{ color: '#8b949e' },
}

function detectLang(code, kind) {
  if (kind === 'html') return 'html'
  if (/import\s|def\s|pickle\.|class\s/.test(code)) return 'python'
  return 'bash'
}

export default function CodeBlock({ code, unfilled, kind }) {
  const [copied, setCopied] = useState(false)
  const type = kind || 'shell'
  const openable = type === 'url' && isOpenableUrl(code)

  function handleOpen() {
    window.open(code.trim(), '_blank', 'noopener')
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback — silently fail
    }
  }

  const lang = detectLang(code, type)

  return (
    <div className="relative mt-2 rounded-md border border-dark-border overflow-hidden group">
      <SyntaxHighlighter
        language={lang}
        style={darkTheme}
        customStyle={{
          margin: 0,
          padding: '0.75rem 1rem',
          background: '#0d1117',
          borderRadius: 0,
        }}
        wrapLongLines={false}
      >
        {code}
      </SyntaxHighlighter>

      {/* Action buttons + hints */}
      <div className="absolute top-2 right-2 flex items-center gap-1.5">
        {type === 'html' && (
          <span
            title="Browser/HTML payload — inject this into the vulnerable parameter or host it as a file. Do NOT paste it into a terminal."
            className="bg-[#21262d] border border-[#58a6ff]/50 text-[#58a6ff]
                       rounded px-2 py-0.5 text-xs font-medium"
          >
            payload — inject, not shell
          </span>
        )}
        {type === 'url' && !openable && (
          <span
            title="Fill the target value in the panel above, then this becomes an openable link"
            className="bg-[#21262d] border border-amber-500/50 text-amber-400
                       rounded px-2 py-0.5 text-xs font-medium"
          >
            link — fill target
          </span>
        )}
        {unfilled && (
          <span
            title="This command still has [PLACEHOLDER] values — fill them in the panel above"
            className="bg-[#21262d] border border-amber-500/50 text-amber-400
                       rounded px-2 py-0.5 text-xs font-medium"
          >
            needs values
          </span>
        )}
        {openable && (
          <button
            onClick={handleOpen}
            aria-label="Open payload URL in browser"
            className="bg-[#21262d] hover:bg-[#1f6feb]
                       text-[#8b949e] hover:text-white
                       border border-dark-border
                       rounded px-2 py-0.5 text-xs font-medium
                       transition-colors duration-150
                       opacity-0 group-hover:opacity-100"
          >
            Open ↗
          </button>
        )}
        <button
          onClick={handleCopy}
          aria-label="Copy command"
          className="bg-[#21262d] hover:bg-[#30363d]
                     text-[#8b949e] hover:text-gray-100
                     border border-dark-border
                     rounded px-2 py-0.5 text-xs font-medium
                     transition-colors duration-150
                     opacity-0 group-hover:opacity-100"
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}
