// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

export type Hit = { score: number; /** Positions of the letters that matched. */ marks: number[] }

/**
 * Every word you type has to land somewhere: the start of a word, inside one,
 * or as initials ("rs" finds "Radiator swap"). Order doesn't matter.
 */
export function match(query: string, text: string): Hit | null {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const hay = text.toLowerCase()
  const starts = [...hay].flatMap((_, i) => (/[a-z0-9]/.test(hay[i]) && (i === 0 || !/[a-z0-9]/.test(hay[i - 1])) ? [i] : []))
  const marks = new Set<number>()
  let score = 0
  for (const w of words) {
    const free = (i: number) => !marks.has(i)
    const head = starts.find((s) => hay.startsWith(w, s) && free(s))
    if (head !== undefined) {
      score += 10 - Math.min(5, starts.indexOf(head)) + (head === 0 ? 3 : 0)
      for (let i = 0; i < w.length; i++) marks.add(head + i)
      continue
    }
    const inside = w.length > 1 ? [...hay].findIndex((_, i) => hay.startsWith(w, i) && free(i)) : -1
    if (inside >= 0) {
      score += 3
      for (let i = 0; i < w.length; i++) marks.add(inside + i)
      continue
    }
    const first = w.length > 1 ? starts.findIndex((_, k) => [...w].every((c, i) => hay[starts[k + i]] === c)) : -1
    if (first < 0) return null
    score += 4
    for (let i = 0; i < w.length; i++) marks.add(starts[first + i])
  }
  return { score, marks: [...marks].sort((a, b) => a - b) }
}
