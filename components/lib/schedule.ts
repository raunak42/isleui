// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

export type Job = {
  id: string
  title: string
  customer: string
  kind: 'install' | 'repair' | 'service'
  /** null means nobody has it yet. */
  techId: string | null
  /** Minutes since midnight. */
  start: number
  duration: number
  /** A certificate the technician must hold. */
  needs?: string
  state?: 'done' | 'active' | 'booked'
}
export type Technician = { id: string; name: string; skills: string[] }
export type Day = { from: number; to: number; travel: number; now?: number }

export type Verdict =
  | { kind: 'fits'; start: number }
  | { kind: 'shifted'; start: number; reason: string }
  | { kind: 'refused'; reason: string }

export const SNAP = 15
export const snapTo = (min: number, step = SNAP) => Math.round(min / step) * step

/** Every start time that works, as [earliest, latest] pairs. Travel time counts as busy. */
export function openings(job: Job, techId: string, jobs: Job[], day: Day): [number, number][] {
  const busy = jobs.filter((j) => j.techId === techId && j.id !== job.id).sort((a, b) => a.start - b.start)
  const floor = Math.max(day.from, day.now === undefined ? day.from : Math.ceil(day.now / SNAP) * SNAP)
  const out: [number, number][] = []
  let open = floor
  for (const b of busy) {
    const latest = b.start - day.travel - job.duration
    if (latest >= open) out.push([open, latest])
    open = Math.max(open, b.start + b.duration + day.travel)
  }
  const latest = day.to - job.duration
  if (latest >= open) out.push([open, latest])
  return out
}

/** What would happen if this job were dropped here? Answered while it is still in the air. */
export function judge(job: Job, tech: Technician, start: number, jobs: Job[], day: Day, clock: (m: number) => string): Verdict {
  const first = tech.name.split(' ')[0]
  if (job.needs && !tech.skills.includes(job.needs)) return { kind: 'refused', reason: `${first} doesn’t do ${job.needs}` }

  const slots = openings(job, tech.id, jobs, day)
  if (slots.length === 0) return { kind: 'refused', reason: `${first} has no gap this long` }

  let best = slots[0][0]
  for (const [lo, hi] of slots) {
    const candidate = Math.min(hi, Math.max(lo, start))
    if (Math.abs(candidate - start) < Math.abs(best - start)) best = candidate
  }
  if (best === start) return { kind: 'fits', start }

  const end = start + job.duration
  const others = jobs.filter((j) => j.techId === tech.id && j.id !== job.id)
  const hit = others.find((j) => start < j.start + j.duration && end > j.start)
  const near = others.find((j) => start < j.start + j.duration + day.travel && end + day.travel > j.start)
  const reason = hit
    ? best < start
      ? `${hit.title} starts at ${clock(hit.start)}`
      : `${hit.title} runs until ${clock(hit.start + hit.duration)}`
    : near
      ? `Needs ${day.travel} min to drive`
      : day.now !== undefined && start < day.now
        ? 'That time has passed'
        : 'Outside working hours'
  return { kind: 'shifted', start: best, reason }
}

/** Longest this job can run before it hits the next one. */
export function maxDuration(job: Job, jobs: Job[], day: Day) {
  const next = jobs
    .filter((j) => j.techId === job.techId && j.id !== job.id && j.start >= job.start + job.duration)
    .sort((a, b) => a.start - b.start)[0]
  return (next ? next.start - day.travel : day.to) - job.start
}
