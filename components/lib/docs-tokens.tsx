// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import type { ReactNode } from 'react'

/*
  A small highlighter for docs samples. It knows strings, comments, numbers, keywords, function calls and
  shell flags, which is all a reader's eye needs to find its way around a short sample. A full grammar
  would weigh more than every component on the page together.
*/
export type Lang = 'ts' | 'js' | 'py' | 'go' | 'sh' | 'json' | 'rb'

const KEYWORDS = new Set([
  'const', 'let', 'var', 'await', 'async', 'import', 'from', 'export', 'return', 'new', 'function', 'if', 'else', 'for', 'of', 'in',
  'with', 'as', 'def', 'class', 'func', 'package', 'nil', 'err', 'defer', 'try', 'catch', 'throw', 'type', 'interface',
  'true', 'false', 'null', 'None', 'True', 'False', 'require', 'do', 'end', 'puts',
])

const RX = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`)|(\s-{1,2}[A-Za-z][\w-]*)|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(\s*\()?/g

/** Colors come from the status tokens, so a sample looks designed in light and dark without a palette of its own. */
export const tone = {
  comment: 'text-ink-3 italic',
  string: 'text-ok',
  flag: 'text-info',
  number: 'text-warn',
  keyword: 'text-info',
  call: 'text-ink font-medium',
  key: 'text-ink',
  plain: 'text-ink-2',
} as const

export function highlight(code: string, lang: Lang): ReactNode[] {
  const out: ReactNode[] = []
  const hash = lang === 'py' || lang === 'sh' || lang === 'rb'
  let at = 0, n = 0
  const push = (text: string, cls: string) => { if (text) out.push(<span key={n++} className={cls}>{text}</span>) }
  for (const m of code.matchAll(RX)) {
    const i = m.index ?? 0
    if (i > at) push(code.slice(at, i), tone.plain)
    const [all, comment, string, flag, num, word, paren] = m
    if (comment) push(all, (comment.startsWith('#') ? hash : lang !== 'sh' && lang !== 'json') ? tone.comment : tone.plain)
    else if (string) push(string, lang === 'json' && /^\s*:/.test(code.slice(i + all.length)) ? tone.key : tone.string)
    else if (flag) push(flag, lang === 'sh' ? tone.flag : tone.plain)
    else if (num) push(num, tone.number)
    else if (word && KEYWORDS.has(word)) { push(word, tone.keyword); if (paren) push(paren, tone.plain) }
    else if (word && paren) { push(word, tone.call); push(paren, tone.plain) }
    else push(all, lang === 'sh' && word === 'curl' ? tone.call : tone.plain)
    at = i + all.length
  }
  if (at < code.length) push(code.slice(at), tone.plain)
  return out
}
