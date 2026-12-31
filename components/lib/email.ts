// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

/** The big mail providers, as name and ending. */
const known = [['gmail', 'com'], ['icloud', 'com'], ['outlook', 'com'], ['hotmail', 'com'], ['yahoo', 'com'], ['proton', 'me'], ['protonmail', 'com'], ['fastmail', 'com'], ['googlemail', 'com']]
/** Real providers that only look like a slip. */
const real = new Set(['mail', 'email', 'ymail', 'gmx', 'hey', 'live', 'me', 'aol', 'zoho', 'photon'])
/** Ways people miss “com”. */
const slips = new Set(['con', 'cmo', 'ocm', 'co', 'vom', 'xom', 'comm', 'coom', 'cim', 'cpm', 'om', 'cm', 'c0m', 'cop'])

/** How many slips apart two words are. Swapping two letters counts as one. */
export function apart(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[a.length][b.length]
}
/** The address they probably meant, or nothing if it looks right as it is. */
export function meant(address: string): { before: string; domain: string } | undefined {
  const at = address.trim().lastIndexOf('@'), before = address.trim().slice(0, at), domain = address.trim().slice(at + 1).toLowerCase(), dot = domain.indexOf('.')
  if (at < 1 || dot < 1 || domain.indexOf('.', dot + 1) > 0) return
  const name = domain.slice(0, dot), end = domain.slice(dot + 1)
  if (real.has(name) || !end) return
  for (const [n, e] of known) {
    const off = apart(name, n)
    if (off > (n.length >= 8 ? 2 : 1) || (end !== e && !(e === 'com' && slips.has(end)))) continue
    return off || end !== e ? { before, domain: `${n}.${e}` } : undefined
  }
}
/** What’s missing from an address, in words, or nothing if it could be real. */
export function missing(address: string) {
  const a = address.trim()
  if (!a) return 'Type your email first'
  if (/\s/.test(a)) return 'There’s a space in the middle'
  const parts = a.split('@')
  if (parts.length === 1) return 'Add the @ and what comes after it'
  if (parts.length > 2) return 'There are two @ signs'
  if (!parts[0]) return 'Add the part before the @'
  if (!/^[^.]+(\.[^.]+)*\.[^.]{2,}$/.test(parts[1])) return `Finish the part after the @, like ${parts[1].split('.').find(Boolean) ?? 'company'}.com`
}
