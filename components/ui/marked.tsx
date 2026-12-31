// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

/** Text with the letters that matched your search in bold. */
export function Marked({ text, marks }: { text: string; marks?: number[] }) {
  if (!marks?.length) return <>{text}</>
  const hit = new Set(marks)
  const runs: { on: boolean; text: string }[] = []
  ;[...text].forEach((c, i) => {
    const last = runs.at(-1)
    if (last && last.on === hit.has(i)) last.text += c
    else runs.push({ on: hit.has(i), text: c })
  })
  return <>{runs.map((r, i) => (r.on ? <mark key={i} className="bg-transparent font-semibold text-ink">{r.text}</mark> : <span key={i}>{r.text}</span>))}</>
}
