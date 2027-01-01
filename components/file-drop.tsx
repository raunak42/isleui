'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowDown, Check, File as FileIcon, FileText, RotateCw, X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { plural } from './lib/format'

type Row = { id: string; file: File; url?: string; progress: number; state: 'going' | 'done' | 'failed'; why?: string }
type Props = {
  label: string
  /** Report progress from 0 to 1. Reject with a reason to offer another try. */
  upload: (file: File, onProgress: (share: number) => void, signal: AbortSignal) => Promise<void>
  accept?: string[]
  maxBytes?: number
  /** What it takes, in words. */
  kinds?: string
  /** Lets a demo hand over files without a file window. */
  sample?: () => File[]
}

const size = (b: number) => (b < 1000 ? `${b} B` : b < 1e6 ? `${Math.round(b / 1000)} KB` : `${+(b / 1e6).toFixed(1)} MB`)
const middle = (name: string) => { const dot = name.lastIndexOf('.'); return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''] }

/** Tells you how many files you're holding, and what's wrong with the ones it can't take. */
export function FileDrop({ label, upload, accept = [], maxBytes = Infinity, kinds = 'Photos and PDFs', sample }: Props) {
  const [rows, setRows] = useState<Row[]>([])
  const [over, setOver] = useState<{ n: number; bad: number } | null>(null)
  const [refused, setRefused] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null)
  const zone = useRef<HTMLButtonElement>(null)
  const depth = useRef(0)
  const running = useRef(new Map<string, AbortController>())
  const urls = useRef(new Set<string>())
  const id = useId()
  const [say, region] = useAnnouncer()

  useEffect(() => {
    const jobs = running.current
    const made = urls.current
    return () => { jobs.forEach((j) => j.abort()); made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [])

  /* Missing the box by a few pixels shouldn't make the browser open the file and leave the page. */
  useEffect(() => {
    const hold = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    addEventListener('dragover', hold)
    addEventListener('drop', hold)
    return () => { removeEventListener('dragover', hold); removeEventListener('drop', hold) }
  }, [])

  const change = (rid: string, next: Partial<Row>) => setRows((all) => all.map((r) => (r.id === rid ? { ...r, ...next } : r)))
  const send = async (row: Row) => {
    const stop = new AbortController()
    running.current.set(row.id, stop)
    change(row.id, { state: 'going', progress: 0, why: undefined })
    try {
      await upload(row.file, (p) => !stop.signal.aborted && change(row.id, { progress: p }), stop.signal)
      if (stop.signal.aborted) return
      change(row.id, { state: 'done', progress: 1 })
      say(`${row.file.name} added`)
    } catch (e) {
      if (stop.signal.aborted) return
      const why = e instanceof Error ? e.message : 'The upload stopped'
      change(row.id, { state: 'failed', why })
      say(`${row.file.name} didn’t upload. ${why}`)
    } finally {
      if (running.current.get(row.id) === stop) running.current.delete(row.id)
    }
  }
  const allowed = (type: string, name = '') => !accept.length || accept.some((a) => (a.endsWith('/*') ? type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? name.toLowerCase().endsWith(a) : type === a))
  const add = (files: File[]) => {
    const no: string[] = []
    const fresh: Row[] = []
    for (const file of files) {
      const twin = [...rows, ...fresh].some((r) => r.file.name === file.name && r.file.size === file.size)
      if (twin) no.push(`${file.name} is already here`)
      else if (!allowed(file.type, file.name)) no.push(`${file.name} isn’t a type you can add`)
      else if (file.size > maxBytes) no.push(`${file.name} is ${size(file.size)}. The limit is ${size(maxBytes)}`)
      else if (!file.size) no.push(`${file.name} is empty`)
      else {
        const url = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
        if (url) urls.current.add(url)
        fresh.push({ id: crypto.randomUUID(), file, url, progress: 0, state: 'going' })
      }
    }
    setRefused(no)
    if (no.length) say(no.join('. '))
    if (!fresh.length) return
    setRows((all) => [...all, ...fresh])
    fresh.forEach((r) => void send(r))
  }
  const remove = (r: Row) => {
    running.current.get(r.id)?.abort()
    setRows((all) => all.filter((x) => x.id !== r.id))
    say(`${r.file.name} removed`)
    zone.current?.focus({ preventScroll: true })
  }

  const going = rows.filter((r) => r.state === 'going')
  const failed = rows.filter((r) => r.state === 'failed')
  const done = rows.length - going.length - failed.length

  return (
    <Kit>
      <section
        aria-label={label}
        onPaste={(e) => { const files = [...e.clipboardData.files]; if (files.length) { e.preventDefault(); add(files) } }}
        onDragEnter={(e) => {
          if (![...e.dataTransfer.types].includes('Files')) return
          e.preventDefault()
          depth.current++
          const items = [...e.dataTransfer.items].filter((i) => i.kind === 'file')
          setOver({ n: items.length, bad: items.filter((i) => i.type && !allowed(i.type)).length })
        }}
        onDragOver={(e) => { if (over) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } }}
        onDragLeave={() => { if (--depth.current <= 0) { depth.current = 0; setOver(null) } }}
        onDrop={(e) => { if (!over) return; e.preventDefault(); depth.current = 0; setOver(null); add([...e.dataTransfer.files]) }}
        className="w-full max-w-[480px] rounded-2xl bg-surface p-5 shadow-1"
      >
        <div className="flex items-baseline justify-between">
          <h3 className="font-semibold">{label}</h3>
          <Swap id={`${going.length}-${failed.length}-${done}`} align="end" className="text-[13px] text-ink-3">
            {going.length ? `${done} of ${rows.length} uploaded` : failed.length ? `${failed.length} didn’t upload` : rows.length ? `${plural(rows.length, 'file')}, ${size(rows.reduce((n, r) => n + r.file.size, 0))}` : ''}
          </Swap>
        </div>

        <button
          ref={zone}
          type="button"
          aria-describedby={`${id}-rules`}
          onClick={() => input.current?.click()}
          className={cn(
            'group mt-3 flex w-full items-center gap-3.5 rounded-xl p-3 text-left transition-[background-color,box-shadow] duration-150',
            over ? 'bg-live-soft shadow-[inset_0_0_0_2px_var(--live-line)]' : 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)] hover:bg-press',
          )}
        >
          <span className={cn('grid size-11 shrink-0 place-items-center rounded-[10px] transition-[background-color,color,translate] duration-200 ease-out', over ? '-translate-y-0.5 bg-live text-live-ink' : 'bg-raised shadow-1')}>
            <Swap id={over ? `n${over.n}` : 'arrow'} align="center">{over && over.n > 0 ? <b className="nums text-[17px] font-semibold">{over.n - over.bad}</b> : <ArrowDown className="size-4.5" />}</Swap>
          </span>
          <span className="min-w-0">
            <span className="block font-medium">{over ? (over.n ? `Drop to add ${plural(over.n - over.bad, 'file')}` : 'Drop to add') : 'Drop files, paste, or choose'}</span>
            <span id={`${id}-rules`} className="block text-[13px] text-ink-2">{over?.bad ? `${plural(over.bad, 'file')} will be left out` : `${kinds}${maxBytes < Infinity ? ` up to ${size(maxBytes)}` : ''}`}</span>
          </span>
        </button>
        <input ref={input} type="file" multiple hidden accept={accept.join(',')} onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = '' }} />

        <AnimatePresence initial={false}>
          {refused.length > 0 && (
            <Fold key="refused">
              <div role="alert" className="mt-3 flex items-start justify-between gap-2 rounded-lg bg-warn-soft py-2 pr-1.5 pl-3 text-[13px] text-warn">
                <ul className="min-w-0 space-y-0.5 py-0.5">{refused.map((r) => <li key={r} className="break-words">{r}</li>)}</ul>
                <button type="button" aria-label="Dismiss" onClick={() => setRefused([])} className="hit grid size-6 shrink-0 place-items-center rounded-md hover:bg-warn/10"><X className="size-3.5" /></button>
              </div>
            </Fold>
          )}
        </AnimatePresence>

        <ul className="mt-1">
          <AnimatePresence initial={false}>
            {rows.map((r) => {
              const [stem, end] = middle(r.file.name)
              return (
                <li key={r.id}>
                  <Fold bleed>
                    <div className="group/file flex items-center gap-3 pt-3">
                      <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-sunken text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]">
                        {r.url ? <img src={r.url} alt="" className={cn('size-full object-cover transition-opacity duration-300', r.state !== 'done' && 'opacity-45')} /> : r.file.type === 'application/pdf' ? <FileText className="size-4.5" /> : <FileIcon className="size-4.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex"><span className="truncate">{stem}</span><span className="shrink-0">{end}</span></p>
                        <div className="relative h-5 text-[13px]">
                          <span className={cn('absolute inset-0 flex items-center gap-1.5 truncate transition-opacity duration-150', r.state === 'going' ? 'opacity-0' : 'opacity-100 delay-150', r.state === 'failed' ? 'text-bad' : 'text-ink-3')}>{r.state === 'failed' ? r.why : size(r.file.size)}</span>
                          <span role="progressbar" aria-label={`Uploading ${r.file.name}`} aria-valuenow={Math.round(r.progress * 100)} aria-hidden={r.state !== 'going'} className={cn('absolute inset-x-0 top-2 h-1 overflow-hidden rounded-full bg-press transition-opacity delay-150 duration-150', r.state !== 'going' && 'opacity-0')}>
                            <span className="block h-full origin-left rounded-full bg-ink transition-transform duration-200 ease-out" style={{ transform: `scaleX(${r.progress})` }} />
                          </span>
                        </div>
                      </div>
                      {r.state === 'failed' && <Button size="sm" onClick={() => void send(r)}><RotateCw className="size-3.5" /> Retry</Button>}
                      <span className="relative grid size-7 shrink-0 place-items-center">
                        {r.state === 'done' && <Check aria-label="Uploaded" className="size-4 animate-appear text-ok transition-opacity duration-100 group-focus-within/file:opacity-0 group-hover/file:opacity-0 [@media(hover:none)]:hidden" />}
                        <button type="button" aria-label={`${r.state === 'going' ? 'Cancel' : 'Remove'} ${r.file.name}`} onClick={() => remove(r)} className={cn('press hit absolute! inset-0 grid place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink', r.state === 'done' && 'opacity-0 group-hover/file:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100')}><X className="size-3.5" /></button>
                      </span>
                    </div>
                  </Fold>
                </li>
              )
            })}
          </AnimatePresence>
        </ul>
        {sample && <Button size="sm" variant="ghost" className="mt-3 -ml-2" onClick={() => add(sample())}>Use sample files</Button>}
        {region}
      </section>
    </Kit>
  )
}
