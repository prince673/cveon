import { useState } from 'react'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash'
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python'
import html from 'react-syntax-highlighter/dist/esm/languages/prism/markup'
import { hasVoted, toggleVote } from '../utils/commandVotes'
import { StarIcon } from './icons'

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

export default function CodeBlock({ code, kind, voteTarget }) {
  const type = kind || 'shell'

  // Votes belong to the guide's command template, not to the user's filled-in
  // values, so the star keeps its state when placeholders change.
  const target = voteTarget || code
  // Votes live in localStorage. In a browser whose stored vote differs from
  // the pre-rendered (unvoted) HTML, suppressHydrationWarning on the button
  // keeps React from treating the attribute difference as an error; the
  // state itself is already correct so the first click toggles properly.
  const [voteState, setVoteState] = useState(() => ({ target, voted: hasVoted(target) }))
  const voted = voteState.target === target ? voteState.voted : hasVoted(target)

  function handleVote() {
    setVoteState({ target, voted: toggleVote(target) })
  }

  const lang = detectLang(code, type)

  return (
    <div className="relative mt-2 rounded-md border border-dark-border overflow-hidden">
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

      {/* The only control on the command: a star vote in the corner. */}
      <button
        onClick={handleVote}
        suppressHydrationWarning
        aria-pressed={voted}
        aria-label={voted ? 'Remove your vote that this command is correct' : 'Vote that this command is correct'}
        title={
          voted
            ? 'You marked this command as correct — click to remove it. Saved only in this browser.'
            : 'Mark this command as correct. Saved only in this browser.'
        }
        className={`absolute top-2 right-2 inline-flex items-center justify-center rounded border p-1.5
                    transition-colors duration-150 ${
          voted
            ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
            : 'bg-[#21262d] border-dark-border text-[#8b949e] hover:text-amber-300 hover:border-amber-500/40'
        }`}
      >
        <StarIcon size={13} fill={voted ? 'currentColor' : 'none'} />
      </button>
    </div>
  )
}
