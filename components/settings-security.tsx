'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Copy, Download, Fingerprint, Laptop, LockKeyhole, Monitor, Smartphone, Tablet } from 'lucide-react'
import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Morph } from './ui/morph'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { plural } from './lib/format'
import { exit, fold } from './lib/motion'
import { useStill } from './lib/still'

export type Device = {
  id: string
  kind: 'laptop' | 'phone' | 'tablet' | 'desktop'
  /** Read in a sentence, so “Ines’s phone” rather than “Phone”. */
  name: string
  app: string
  /** “City, Country” */
  place: string
  seen: string
  ip?: string
  current?: boolean
  /** The first sign-in from this place. */
  unfamiliar?: boolean
}
export type Passkey = { id: string; name: string; detail: string }
type Props = {
  twoStep?: boolean
  passkeys: Passkey[]
  devices: Device[]
  /** What setting up two-step needs: the QR code to scan (draw it with your QR library), the same key typed out, and backup codes. */
  setup: { qr: ReactNode; secret: string; codes: string[] }
  /** Return why the code is wrong, or nothing. */
  verify: (code: string) => Promise<string | undefined>
  /** Ask the browser for a new passkey. Return it, or why it didn’t happen. */
  addPasskey: () => Promise<Passkey | string>
  /** Return why it couldn’t, or nothing. */
  signOut?: (ids: string[]) => Promise<string | void>
  onChange?: (now: { twoStep: boolean; passkeys: Passkey[]; devices: Device[] }) => void
}
type Ask = { kind: 'off' } | { kind: 'key'; id: string } | { kind: 'device'; id: string } | { kind: 'others' }
type Part = string | { id: 'password' | 'code' | 'passkey'; text: string }

const icons = { laptop: Laptop, phone: Smartphone, tablet: Tablet, desktop: Monitor }
const chipIcons = { password: LockKeyhole, code: Smartphone, passkey: Fingerprint }
const city = (d: Device) => d.place.split(',')[0]
const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/** What a stranger would need to get in, said plainly. The settings below are just ways of changing this sentence. */
function said(twoStep: boolean, keys: number): Part[] {
  const pw = { id: 'password', text: 'your password' } as const
  const pk = { id: 'passkey', text: keys === 1 ? 'your passkey' : `one of ${keys} passkeys` } as const
  if (twoStep) return ['To get in, someone needs ', pw, ' and ', { id: 'code', text: 'a code from your phone' }, ...(keys ? [', or ', pk] : []), '.']
  return ['Anyone with ', pw, ' can get in', ...(keys ? [', or with ', pk] : []), '.']
}

/**
 * Two-step sign-in, passkeys and signed-in devices in one card, under one sentence that says what it takes to get in.
 * Point at anything that would weaken it and the sentence shows what you’d lose before you lose it.
 */
export function SettingsSecurity({ twoStep = false, passkeys, devices, setup, verify, addPasskey, signOut, onChange }: Props) {
  const [on, setOn] = useState(twoStep)
  const [keys, setKeys] = useState(passkeys)
  const [seen, setSeen] = useState(devices)
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0)
  const [kept, setKept] = useState(false)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [point, setPoint] = useState<Ask | null>(null)
  const [leaving, setLeaving] = useState<Record<string, string>>({})
  const [adding, setAdding] = useState(false)
  const [why, setWhy] = useState<{ where: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const root = useRef<HTMLElement>(null)
  /* Which button opened the question, so the keyboard goes back to it. The button itself may have been swapped out meanwhile. */
  const back = useRef('')
  const twoHead = useRef<HTMLHeadingElement>(null)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const still = useStill()
  const [say, region] = useAnnouncer()
  const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.current.delete(t); fn() }, ms); timers.current.add(t) }
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout) }, [])

  const tell = useRef(onChange)
  useEffect(() => { tell.current = onChange })
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } tell.current?.({ twoStep: on, passkeys: keys, devices: seen }) }, [on, keys, seen])

  const live = seen.filter((d) => !leaving[d.id])
  const others = live.filter((d) => !d.current)
  const here = seen.find((d) => d.current)

  /* What you’re pointing at, or being asked about. The sentence marks what it would take away. */
  const what = ask ?? point
  const going = new Set<string>(what?.kind === 'off' ? ['code'] : what?.kind === 'key' && keys.length === 1 ? ['passkey'] : [])
  const parts = said(on, keys.length)
  const weak = !on
  const cities = [...new Set(live.map(city))]
  const noteFor = (a: Ask | null) => a?.kind === 'off' ? 'Without it, your password alone gets anyone in.'
    : a?.kind === 'key' ? (keys.length === 1 ? 'You’d be back to your password alone.' : `You’d still have ${plural(keys.length - 1, 'passkey')}.`)
    : a?.kind === 'device' ? `The ${seen.find((d) => d.id === a.id)?.kind} in ${city(seen.find((d) => d.id === a.id)!)} would need your password.`
    : a?.kind === 'others' ? `Only this one${here ? `, in ${city(here)},` : ''} would stay signed in.`
    : weak ? 'One leaked password is all it takes.'
    : `Open on ${plural(live.length, 'device')}${cities.length ? `: ${list(cities)}` : ''}.`
  const note = noteFor(what)
  const notes = [null, { kind: 'off' }, { kind: 'others' }, ...keys.map((k) => ({ kind: 'key', id: k.id })), ...live.map((d) => ({ kind: 'device', id: d.id }))].map((a) => noteFor(a as Ask | null))

  const open = (a: Ask, from: HTMLElement) => { back.current = from.dataset.back ?? ''; setWhy(null); setAsk(a) }
  const close = () => { setAsk(null); setPoint(null); requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-back="${back.current}"]`)?.focus({ preventScroll: true })) }
  /* A finger has no hover: on a phone the sentence changes when the question opens instead. */
  const hover = (a: Ask) => ({
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && setPoint(a),
    onPointerLeave: () => setPoint(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(':focus-visible') && setPoint(a),
    onBlur: () => setPoint(null),
  })

  const finish = () => {
    setOn(true); setStep(0); setKept(false)
    say(`Two-step sign-in is on. ${plural(setup.codes.length, 'backup code')} saved`)
    requestAnimationFrame(() => twoHead.current?.focus({ preventScroll: true }))
  }
  const turnOff = () => { setOn(false); setAsk(null); setPoint(null); say('Two-step sign-in is off'); requestAnimationFrame(() => twoHead.current?.focus({ preventScroll: true })) }
  const removeKey = (id: string) => {
    const k = keys.find((x) => x.id === id)
    setKeys((all) => all.filter((x) => x.id !== id)); setAsk(null); setPoint(null)
    say(`${k?.name} removed`)
  }
  const add = async () => {
    if (adding) return
    setAdding(true); setWhy(null)
    const got = await addPasskey().catch(() => 'That didn’t work. Nothing was added.')
    setAdding(false)
    if (typeof got === 'string') { setWhy({ where: 'keys', text: got }); say(got); return }
    setKeys((all) => [...all, got])
    say(`${got.name} added`)
  }
  const leave = async (ids: string[]) => {
    if (busy) return
    setBusy(true)
    const no = await (signOut?.(ids) ?? Promise.resolve()).catch(() => 'We couldn’t reach the server. Nothing has changed.')
    setBusy(false)
    if (no) { setWhy({ where: 'devices', text: no }); say(no); return }
    setAsk(null); setPoint(null)
    /* Each says goodbye where it was, then folds away, one after another. */
    ids.forEach((id, i) => later(() => setLeaving((all) => ({ ...all, [id]: `Signed out of the ${seen.find((d) => d.id === id)!.kind} in ${city(seen.find((d) => d.id === id)!)}` })), still ? 0 : i * 90))
    later(() => { setSeen((all) => all.filter((d) => !ids.includes(d.id))); setLeaving({}) }, (still ? 0 : ids.length * 90) + 1500)
    say(ids.length === 1 ? `Signed out of the ${seen.find((d) => d.id === ids[0])!.kind} in ${city(seen.find((d) => d.id === ids[0])!)}` : `Signed out of ${plural(ids.length, 'device')}`)
    requestAnimationFrame(() => here && document.getElementById(`sec-${here.id}`)?.focus({ preventScroll: true }))
  }

  return (
    <Kit>
      <section ref={root} aria-label="Sign-in and security" className="w-full max-w-[640px] rounded-2xl bg-surface text-[14px] shadow-1">
        <header className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 overflow-hidden rounded-t-2xl border-b border-line py-6 pr-4 pl-5 max-sm:grid-cols-1 max-sm:pt-2 max-sm:pr-4 max-sm:pb-5 max-sm:pl-4">
          <div className="min-w-0">
            <h3 className="text-[13px] leading-5 font-medium text-ink-2">Sign-in and security</h3>
            <Morph id={`${on}-${keys.length}`} block time={0.3}>
              <p className="mt-1.5 text-[20px] leading-[36px] font-medium tracking-[-0.015em] text-pretty max-sm:text-[17px] max-sm:leading-[31px]">
                {parts.map((p, i) => (typeof p === 'string' ? <span key={i}>{p}</span> : <Chip key={p.id} icon={chipIcons[p.id]} going={going.has(p.id)}>{p.text}</Chip>))}
              </p>
            </Morph>
            <div className="mt-2 grid text-[13px] text-pretty">
              {/* Every line it might say, laid invisibly in the same spot, so pointing at a button never moves it. Phones have no pointing, so they skip the reserve. */}
              {[...new Set(notes)].map((n) => <span key={n} aria-hidden className="invisible [grid-area:1/1] max-sm:hidden">{n}</span>)}
              <Swap id={note} className="[grid-area:1/1]"><span className={cn(what ? 'text-bad' : weak ? 'text-warn' : 'text-ink-2')}>{note}</span></Swap>
            </div>
          </div>
          <Panes on={on} forming={on || !step ? 0 : step - 0.5} lifting={going.has('code')} />
        </header>

        {/* Two-step */}
        <div className="border-b border-line px-5 py-4 max-sm:px-4">
          <Row
            title={<h4 ref={twoHead} tabIndex={-1} className="font-medium outline-none">Two-step sign-in</h4>}
            desc={on ? `On. Your authenticator app gives the code, and ${plural(setup.codes.length, 'backup code')} cover a lost phone.` : 'A 6-digit code from an app on your phone, asked for after your password.'}
            action={on ? (
              <span className="flex items-center gap-2">
                <span className="flex h-6 items-center gap-1 rounded-full bg-ok-soft pr-2.5 pl-2 text-[12.5px] font-medium text-ok"><Check className="size-3" strokeWidth={3} aria-hidden />On</span>
                {ask?.kind !== 'off' && <Button size="sm" variant="ghost" className="-mr-2" data-back="off" {...hover({ kind: 'off' })} onClick={(e) => open({ kind: 'off' }, e.currentTarget)}>Turn off</Button>}
              </span>
            ) : step === 0 ? <Button size="sm" onClick={() => { setStep(1); setAsk(null) }}>Set up</Button> : null}
          />
          <AnimatePresence initial={false}>
            {ask?.kind === 'off' && (
              <Fold key="off" bleed>
                <Confirm
                  text={`Turn off two-step sign-in? Your password alone would get anyone in, and your ${plural(setup.codes.length, 'backup code')} would stop working.`}
                  yes="Turn off" no="Keep it on" onYes={turnOff} onNo={close}
                />
              </Fold>
            )}
            {step > 0 && !on && (
              <Fold key="setup" bleed>
                <Setup step={step} setStep={setStep} setup={setup} verify={verify} kept={kept} setKept={setKept} onDone={finish} say={say} />
              </Fold>
            )}
          </AnimatePresence>
        </div>

        {/* Passkeys */}
        <div className="border-b border-line px-5 pt-4 pb-2 max-sm:px-4">
          <Row
            title={<h4 className="font-medium">Passkeys</h4>}
            desc="Sign in with your fingerprint, face or screen lock. Nothing to type, nothing to leak."
            action={<Button size="sm" aria-disabled={adding || undefined} onClick={add}><Swap id={adding ? 'wait' : 'add'} align="center">{adding ? 'Waiting for device' : 'Add a passkey'}</Swap></Button>}
          />
          <Note show={why?.where === 'keys'} text={why?.text} />
          <ul className="mt-1">
            <AnimatePresence initial={false}>
              {keys.map((k) => (
                <Item key={k.id}>
                  <div className="flex items-center gap-3 py-2.5">
                    <Tile><Fingerprint className="size-[18px]" strokeWidth={1.75} /></Tile>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{k.name}</p>
                      <p className="text-[13px] text-pretty text-ink-2"><Dots parts={k.detail.split(' · ')} /></p>
                    </div>
                    {!(ask?.kind === 'key' && ask.id === k.id) && <Button size="sm" variant="ghost" className="-mr-2" data-back={`key-${k.id}`} aria-label={`Remove ${k.name}`} {...hover({ kind: 'key', id: k.id })} onClick={(e) => open({ kind: 'key', id: k.id }, e.currentTarget)}>Remove</Button>}
                  </div>
                  <AnimatePresence initial={false}>
                    {ask?.kind === 'key' && ask.id === k.id && (
                      <Fold key="ask" bleed>
                        <Confirm
                          text={keys.length === 1 && !on ? `Remove ${k.name}? You’d be back to signing in with your password only.` : `Remove ${k.name}? It stops working here straight away. You can add it again later.`}
                          yes="Remove" no="Keep" onYes={() => removeKey(k.id)} onNo={close}
                        />
                      </Fold>
                    )}
                  </AnimatePresence>
                </Item>
              ))}
            </AnimatePresence>
          </ul>
          {!keys.length && <p className="animate-appear pt-1 pb-2 text-[13px] text-ink-3">No passkeys yet.</p>}
        </div>

        {/* Devices */}
        <div className="px-5 pt-4 pb-2 max-sm:px-4">
          <Row
            title={<h4 className="font-medium">Signed in</h4>}
            desc="Where your account is open right now."
            action={others.length > 0 && ask?.kind !== 'others' ? <Button size="sm" variant="ghost" className="-mr-2" data-back="others" {...hover({ kind: 'others' })} onClick={(e) => open({ kind: 'others' }, e.currentTarget)}>Sign out of others</Button> : null}
          />
          <AnimatePresence initial={false}>
            {ask?.kind === 'others' && (
              <Fold key="others" bleed>
                <Confirm
                  text={`Sign out of ${plural(others.length, 'other device')}, in ${list([...new Set(others.map(city))])}? This one stays signed in.`}
                  yes={busy ? 'Signing out' : `Sign out of ${others.length}`} no="Cancel" onYes={() => leave(others.map((d) => d.id))} onNo={close}
                />
              </Fold>
            )}
          </AnimatePresence>
          <Note show={why?.where === 'devices'} text={why?.text} />
          <ul className="mt-1">
            <AnimatePresence initial={false}>
              {seen.map((d) => {
                const Icon = icons[d.kind], bye = leaving[d.id], asking = ask?.kind === 'device' && ask.id === d.id
                return (
                  <Item key={d.id}>
                    <div className="relative">
                      <div className={cn('flex items-center gap-3 py-2.5 transition-opacity duration-200', bye && 'opacity-0')} aria-hidden={!!bye || undefined}>
                        <Tile>{<Icon className="size-[18px]" strokeWidth={1.75} />}</Tile>
                        <div className="min-w-0 flex-1">
                          <p className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium">{d.name}</span>
                            {d.current && <Badge tone="ok">This device</Badge>}
                            {d.unfamiliar && <Badge tone="warn">New place</Badge>}
                          </p>
                          <p className="text-[13px] text-pretty text-ink-2"><Dots parts={[d.place, d.seen, d.app]} /></p>
                        </div>
                        {!d.current && !asking && !bye && (
                          <Button size="sm" variant="ghost" className="-mr-2" data-back={`device-${d.id}`} aria-label={`Sign out of ${d.name} in ${city(d)}`} {...hover({ kind: 'device', id: d.id })} onClick={(e) => open({ kind: 'device', id: d.id }, e.currentTarget)}>Sign out</Button>
                        )}
                        {d.current && <span id={`sec-${d.id}`} tabIndex={-1} className="sr-only">This device, {d.place}</span>}
                      </div>
                      {bye && (
                        <motion.p initial={still ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="absolute inset-0 flex items-center gap-2 text-[13px] text-ink-2">
                          <Check className="size-3.5 text-ok" strokeWidth={3} aria-hidden />{bye}
                        </motion.p>
                      )}
                    </div>
                    <AnimatePresence initial={false}>
                      {asking && (
                        <Fold key="ask" bleed>
                          <Confirm
                            text={<>Sign out of the {d.kind} in <b className="font-medium text-ink">{d.place}</b>? Last seen {d.seen.toLowerCase()} in the {d.app.toLowerCase()}{d.ip ? <>, from <span className="nums">{d.ip}</span></> : ''}. Whoever has it will need your password again.</>}
                            yes={busy ? 'Signing out' : 'Sign out'} no="Cancel" onYes={() => leave([d.id])} onNo={close}
                          />
                        </Fold>
                      )}
                    </AnimatePresence>
                  </Item>
                )
              })}
            </AnimatePresence>
          </ul>
        </div>
        {region}
      </section>
    </Kit>
  )
}

/**
 * What stands between a stranger and your account, as panes of glass stacked on a door: your password, and with two-step a
 * second pane on top. Setting up two-step frosts the empty slot in as you go; point at “Turn off” and that pane lifts away.
 */
function Panes({ on, forming, lifting }: { on: boolean; forming: number; lifting: boolean }) {
  const still = useStill()
  const spring = still ? { duration: 0 } : { type: 'spring' as const, visualDuration: 0.6, bounce: 0.28 }
  const [shine, setShine] = useState(0)
  const was = useRef(on)
  useEffect(() => { if (on && !was.current && !still) setShine((n) => n + 1); was.current = on }, [on, still])
  return (
    <div aria-hidden className="relative h-[150px] w-[188px] [perspective:900px] max-sm:-order-1 max-sm:-ml-3 max-sm:h-[118px] max-sm:w-[150px]">
      <div className="absolute top-1/2 left-1/2 h-[92px] w-[120px] [transform:translate(-50%,-30%)_rotateX(58deg)_rotateZ(-38deg)] [transform-style:preserve-3d] max-sm:h-[74px] max-sm:w-[96px]">
        {/* Its shadow on the table, deeper with every pane */}
        <motion.span className="absolute inset-0 rounded-[18px] bg-[oklch(0.3_0.04_220/0.22)] blur-[10px] dark:bg-black/60" animate={{ opacity: on ? 0.95 : 0.6, scale: on ? 1.04 : 0.96 }} transition={spring} />
        <Pane z={8} tint="sand" icon={LockKeyhole} />
        {/* The second pane: an empty slot, frosting in through setup, then real glass */}
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          initial={false}
          animate={{ z: on ? (lifting ? 74 : 34) : 44, opacity: on ? (lifting ? 0.35 : 1) : 1 }}
          transition={spring}
        >
          {on ? (
            <motion.div className="absolute inset-0" initial={still ? false : { z: 70, opacity: 0 }} animate={{ z: 0, opacity: 1 }} transition={spring}>
              <Pane z={0} tint="aqua" icon={Smartphone} shine={shine} dashed={lifting} />
            </motion.div>
          ) : (
            <div className="absolute inset-0 rounded-[16px] border-[1.5px] border-dashed border-ink-3/40">
              <motion.div
                className="absolute inset-0 rounded-[14px] bg-[linear-gradient(135deg,oklch(0.93_0.06_186/0.85),oklch(0.86_0.08_190/0.7))] dark:bg-[linear-gradient(135deg,oklch(0.52_0.08_186/0.7),oklch(0.42_0.08_195/0.6))]"
                initial={false}
                animate={{ clipPath: `inset(${100 - (forming / 3) * 100}% 0 0 0 round 14px)` }}
                transition={still ? { duration: 0 } : { duration: 0.6, ease: [0.32, 0.72, 0, 1] }}
              />
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}

const tints = {
  sand: 'bg-[linear-gradient(135deg,oklch(0.985_0.012_80/0.95),oklch(0.93_0.03_70/0.85))] dark:bg-[linear-gradient(135deg,oklch(0.5_0.012_250/0.8),oklch(0.36_0.012_250/0.75))]',
  aqua: 'bg-[linear-gradient(135deg,oklch(0.95_0.05_186/0.82),oklch(0.84_0.085_192/0.66))] dark:bg-[linear-gradient(135deg,oklch(0.58_0.085_186/0.72),oklch(0.44_0.08_196/0.62))]',
}
const edges = { sand: 'bg-[oklch(0.84_0.03_70)] dark:bg-[oklch(0.3_0.01_250)]', aqua: 'bg-[oklch(0.72_0.08_195)] dark:bg-[oklch(0.36_0.07_196)]' }
function Pane({ z, tint, icon: Icon, shine = 0, dashed }: { z: number; tint: keyof typeof tints; icon: typeof Fingerprint; shine?: number; dashed?: boolean }) {
  return (
    <>
    {/* The thickness of the glass, a few pixels under its face */}
    <div className={cn('absolute inset-0 rounded-[16px] transition-opacity duration-300', edges[tint], dashed && 'opacity-0')} style={{ transform: `translateZ(${z - 5}px)` }} />
    <div
      className={cn('absolute inset-0 overflow-hidden rounded-[16px] backdrop-blur-[3px] transition-shadow duration-300', tints[tint],
        dashed ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : 'shadow-[inset_0_1px_0_oklch(1_0_0/0.9),inset_0_0_0_1px_oklch(1_0_0/0.55),0_1px_0_oklch(0.3_0.03_220/0.18),0_10px_18px_-8px_oklch(0.3_0.04_220/0.3)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.25),inset_0_0_0_1px_oklch(1_0_0/0.14),0_10px_18px_-8px_oklch(0_0_0/0.6)]')}
      style={{ transform: `translateZ(${z}px)` }}
    >
      <span className="absolute inset-x-3 top-2 h-1/3 rounded-full bg-[linear-gradient(to_bottom,oklch(1_0_0/0.55),transparent)] blur-[2px] dark:bg-[linear-gradient(to_bottom,oklch(1_0_0/0.16),transparent)]" />
      <Icon className={cn('absolute right-3.5 bottom-3 size-6 max-sm:right-2.5 max-sm:bottom-2 max-sm:size-[18px]', tint === 'aqua' ? 'text-[oklch(0.38_0.07_200)] dark:text-[oklch(0.93_0.05_186)]' : 'text-[oklch(0.45_0.03_60)] dark:text-[oklch(0.9_0.02_70)]')} strokeWidth={1.75} />
      {shine > 0 && <motion.span key={shine} className="absolute inset-y-0 w-14 bg-[linear-gradient(100deg,transparent,oklch(1_0_0/0.75),transparent)]" initial={{ left: '-40%' }} animate={{ left: '130%' }} transition={{ duration: 1.1, delay: 0.25, ease: [0.32, 0.72, 0, 1] }} />}
    </div>
    </>
  )
}

function Chip({ icon: Icon, going, children }: { icon: typeof Fingerprint; going: boolean; children: ReactNode }) {
  return (
    <span className={cn('inline-block h-8 rounded-full pr-3 pl-2.5 text-[16px] leading-8 font-medium tracking-normal whitespace-nowrap max-sm:h-7 max-sm:pr-2.5 max-sm:pl-2 max-sm:text-[14.5px] max-sm:leading-7 transition-[background-color,color,box-shadow] duration-200',
      going ? 'bg-bad-soft text-bad shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--bad),transparent_70%)]' : 'bg-sunken text-ink shadow-[inset_0_0_0_1px_var(--line)]')}>
      <Icon className="mr-1.5 inline size-4 align-[-3px] max-sm:size-3.5 max-sm:align-[-2px]" strokeWidth={2} aria-hidden />
      <span className={cn('decoration-[1.5px] transition-[text-decoration-color] duration-200', going ? 'line-through decoration-current' : 'decoration-transparent')}>{children}</span>
    </span>
  )
}

function Row({ title, desc, action }: { title: ReactNode; desc: string; action: ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        {title}
        <div className="mt-0.5 text-[13px] text-pretty text-ink-2"><Swap id={desc}><span>{desc}</span></Swap></div>
      </div>
      <div className="flex min-h-7 shrink-0 items-center">{action}</div>
    </div>
  )
}

/** A line wraps before a dot, never after one. */
const Dots = ({ parts }: { parts: string[] }) => <>{parts.map((p, i) => (i ? <span key={i}> <span className="whitespace-nowrap">·&nbsp;{p}</span></span> : <span key={i}>{p}</span>))}</>
const Tile = ({ children }: { children: ReactNode }) => <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">{children}</span>
const Badge = ({ tone, children }: { tone: 'ok' | 'warn'; children: ReactNode }) => (
  <span className={cn('flex h-5 shrink-0 items-center rounded-full px-1.5 text-[11.5px] font-medium', tone === 'ok' ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn')}>{children}</span>
)

/** A row that folds away when it goes, so nothing below it jumps. */
function Item({ children }: { children: ReactNode }) {
  return (
    <motion.li
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...fold, delay: 0.04 } } }}
      exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: exit } }}
      className="-mx-3 overflow-clip px-3"
    >
      <div className="border-line [li+li>&]:border-t">{children}</div>
    </motion.li>
  )
}

function Note({ show, text }: { show: boolean; text?: string }) {
  return <AnimatePresence initial={false}>{show && <Fold key="why"><p role="alert" className="pt-2 text-[13px] text-bad">{text}</p></Fold>}</AnimatePresence>
}

/** Asks right where you are. The safe answer is never the one that moves. */
function Confirm({ text, yes, no, onYes, onNo }: { text: ReactNode; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  const go = useRef<HTMLButtonElement>(null)
  useEffect(() => { go.current?.focus({ preventScroll: true }) }, [])
  return (
    <div
      role="group"
      aria-label="Confirm"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onNo() } }}
      className="my-2 flex items-end gap-3 rounded-xl bg-sunken p-3 pl-3.5 shadow-[inset_0_0_0_1px_var(--line)] max-sm:flex-col max-sm:items-stretch"
    >
      <p className="min-w-0 flex-1 text-[13px] leading-[19px] text-pretty text-ink-2">{text}</p>
      <div className="flex shrink-0 justify-end gap-1.5">
        <Button size="sm" variant="ghost" onClick={onNo}>{no}</Button>
        <Button ref={go} size="sm" className="bg-bad text-surface shadow-none hover:bg-bad/90" onClick={onYes}>{yes}</Button>
      </div>
    </div>
  )
}

type SetupProps = {
  step: 1 | 2 | 3 | 0; setStep: (s: 0 | 1 | 2 | 3) => void
  setup: Props['setup']; verify: Props['verify']
  kept: boolean; setKept: (k: boolean) => void
  onDone: () => void; say: (t: string) => void
}

/**
 * Scan, type a code, keep the backup codes. Two-step only turns on at the very end, once the codes are kept,
 * so stopping halfway leaves you exactly where you were and never locked out.
 */
function Setup({ step, setStep, setup, verify, kept, setKept, onDone, say }: SetupProps) {
  const [copied, setCopied] = useState<'' | 'key' | 'codes' | 'failed'>('')
  const [nudge, setNudge] = useState(false)
  useEffect(() => { if (!nudge) return; const t = setTimeout(() => setNudge(false), 1400); return () => clearTimeout(t) }, [nudge])
  const next = useRef<HTMLButtonElement>(null)
  const id = useId()
  const steps = ['Scan', 'Type the code', 'Keep backup codes']
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(''), 1800); return () => clearTimeout(t) }, [copied])

  const copy = async (text: string, what: 'key' | 'codes') => {
    try { await navigator.clipboard.writeText(text); setCopied(what); say('Copied'); if (what === 'codes') setKept(true) } catch { setCopied('failed'); say('Couldn’t copy. Select the text and copy it instead') }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([`Backup codes. Each one signs you in once.\n\n${setup.codes.join('\n')}\n`], { type: 'text/plain' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'backup-codes.txt' })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setKept(true)
    say('Downloaded backup-codes.txt')
  }
  const cancel = () => { setStep(0); setKept(false); say('Setup canceled. Nothing changed') }

  return (
    <div
      onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); cancel() } }}
      className="mt-3 rounded-xl bg-sunken shadow-[inset_0_0_0_1px_var(--line)]"
    >
      <ol aria-label="Steps" className="flex items-center gap-1 border-b border-line px-3.5 py-2.5 text-[12.5px] max-sm:gap-0.5">
        {steps.map((s, i) => {
          const n = i + 1, done = step > n, now = step === n
          return (
            <li key={s} aria-current={now ? 'step' : undefined} className={cn('flex min-w-0 items-center gap-1.5', i > 0 && 'before:mx-1.5 before:h-px before:w-4 before:shrink-0 before:bg-line-2 max-sm:before:mx-1 max-sm:before:w-2', now ? 'font-medium text-ink' : done ? 'text-ink-2' : 'text-ink-3')}>
              <span aria-hidden className={cn('grid size-[18px] shrink-0 place-items-center rounded-full text-[11px] font-semibold transition-colors duration-200 nums', done ? 'bg-ok-soft text-ok' : now ? 'bg-ink text-surface' : 'shadow-[inset_0_0_0_1px_var(--line-2)]')}>
                {done ? <Check className="size-2.5" strokeWidth={3.5} /> : n}
              </span>
              <span className={cn('truncate', !now && 'max-sm:hidden')}>{s}</span>
            </li>
          )
        })}
      </ol>
      <Morph id={String(step)} block time={0.32}>
        <div className="p-3.5">
          {step === 1 ? (
            <div className="flex gap-4 max-sm:flex-col">
              {/* Stays white in dark mode too: some phones won’t read a light-on-dark code. */}
              <div className="size-[132px] shrink-0 rounded-[10px] bg-white p-2.5 shadow-[0_0_0_1px_oklch(0_0_0/0.06)] [&_svg]:size-full">{setup.qr}</div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">Scan this with your authenticator app</p>
                <p className="mt-0.5 text-[13px] text-pretty text-ink-2">Open the app, add an account, and point the camera here. It starts showing a new 6-digit code every 30 seconds.</p>
                <p className="mt-3 text-[12.5px] text-ink-3" id={`${id}-key`}>Can’t scan? Type this key instead</p>
                <div className="mt-1 flex items-center gap-1">
                  <code aria-describedby={`${id}-key`} className="min-w-0 rounded-md bg-surface px-2 py-1 font-mono text-[12.5px] tracking-[0.06em] break-all shadow-[inset_0_0_0_1px_var(--line)] select-all">{setup.secret}</code>
                  <Button size="icon" variant="ghost" aria-label="Copy key" onClick={() => copy(setup.secret.replace(/\s/g, ''), 'key')}>
                    <Swap id={copied === 'key' ? 'y' : 'n'} align="center">{copied === 'key' ? <Check className="size-3.5 text-ok" strokeWidth={3} /> : <Copy className="size-3.5" />}</Swap>
                  </Button>
                </div>
              </div>
            </div>
          ) : step === 2 ? (
            <div>
              <p className="font-medium" id={`${id}-code`}>Type the code your app shows now</p>
              <p className="mt-0.5 mb-3 text-[13px] text-ink-2">If it changes while you type, the new one works too.</p>
              <Boxes label={`${id}-code`} verify={verify} onRight={() => { say('Code accepted'); setTimeout(() => setStep(3), 520) }} />
            </div>
          ) : step === 3 ? (
            <div>
              <p className="font-medium">Keep these somewhere other than your phone</p>
              <p className="mt-0.5 text-[13px] text-pretty text-ink-2">If your phone is lost, each code gets you in once. Two-step turns on when you’ve kept them.</p>
              <ol aria-label="Backup codes" className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-[10px] bg-surface px-4 py-3 font-mono text-[13px] tracking-[0.04em] shadow-[inset_0_0_0_1px_var(--line)] select-all max-sm:gap-x-3 max-sm:px-3">
                {setup.codes.map((c, i) => <li key={c} className="flex gap-2.5 whitespace-nowrap"><span aria-hidden className="w-4 text-right text-ink-3 select-none nums">{i + 1}</span>{c}</li>)}
              </ol>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Button size="sm" onClick={() => copy(setup.codes.join('\n'), 'codes')}>
                  <Swap id={copied === 'codes' ? 'y' : 'n'} align="center"><span className="flex items-center gap-1.5">{copied === 'codes' ? <><Check className="size-3.5 text-ok" strokeWidth={3} />Copied</> : <><Copy className="size-3.5" />Copy all</>}</span></Swap>
                </Button>
                <Button size="sm" onClick={download}><Download className="size-3.5" />Download</Button>
                {copied === 'failed' && <span className="animate-appear text-[12.5px] text-bad">Couldn’t copy. Select them instead.</span>}
              </div>
              <label className={cn('mt-2 -ml-2 flex w-fit cursor-pointer items-center gap-2.5 rounded-lg py-1.5 pr-2.5 pl-2 text-[13px] transition-[background-color,box-shadow] duration-300 select-none', nudge && !kept && 'bg-live-soft shadow-[inset_0_0_0_1px_var(--live-line)]')}>
                <input type="checkbox" checked={kept} onChange={(e) => setKept(e.target.checked)} className="peer sr-only" />
                <span aria-hidden className={cn('grid size-[18px] place-items-center rounded-[5px] transition-[background-color,box-shadow] duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink', kept ? 'bg-ink text-surface' : 'bg-surface shadow-[inset_0_0_0_1.5px_var(--line-2)]')}>
                  <Check className={cn('size-3 transition-[opacity,scale] duration-150', kept ? 'opacity-100' : 'scale-50 opacity-0')} strokeWidth={3.5} />
                </span>
                I’ve kept them somewhere safe
              </label>
            </div>
          ) : null}
        </div>
      </Morph>
      <div className="flex items-center justify-between gap-3 border-t border-line px-3.5 py-2.5">
        <Button size="sm" variant="ghost" className="-ml-2" onClick={cancel}>Cancel</Button>
        {step === 1 && <Button ref={next} size="sm" variant="solid" onClick={() => setStep(2)}>I’ve scanned it</Button>}
        {step === 2 && <span className="text-[12.5px] text-ink-3">Checks itself at 6 digits</span>}
        {step === 3 && (
          <Button size="sm" variant="solid" aria-disabled={!kept || undefined} className={cn(!kept && 'opacity-45 hover:bg-ink')} onClick={() => { if (kept) onDone(); else { setNudge(true); say('Copy or download the codes first, or tick the box if you wrote them down') } }}>
            Turn on two-step
          </Button>
        )}
      </div>
    </div>
  )
}

/** Six boxes over one real field, so paste and autofill work. A wrong code stays put and is selected, ready to fix. */
function Boxes({ label, verify, onRight }: { label: string; verify: Props['verify']; onRight: () => void }) {
  const [code, setCode] = useState('')
  const [state, setState] = useState<'typing' | 'checking' | 'wrong' | 'right'>('typing')
  const [why, setWhy] = useState('')
  const [focused, setFocused] = useState(false)
  const [at, setAt] = useState(0)
  const field = useRef<HTMLInputElement>(null)
  const turn = useRef(0)
  const [scope, play] = useAnimate<HTMLDivElement>()
  const still = useStill()
  useEffect(() => { field.current?.focus({ preventScroll: true }) }, [])

  const check = async (c: string) => {
    const mine = ++turn.current
    setState('checking')
    const no = await verify(c).catch(() => 'We couldn’t check it. Try again')
    if (mine !== turn.current) return
    if (!no) { setState('right'); field.current?.blur(); onRight(); return }
    setState('wrong'); setWhy(no)
    if (!still) void play(scope.current, { x: [0, -6, 5, -3, 1, 0] }, { duration: 0.32, ease: 'easeOut' })
    field.current?.select(); setAt(0)
  }
  const change = (raw: string) => {
    const next = raw.replace(/\D/g, '').slice(0, 6)
    setCode(next); setState('typing'); setWhy(''); turn.current++
    setAt(Math.min(next.length, 5))
    if (next.length === 6 && next !== code) void check(next)
  }
  const done = state === 'right'
  return (
    <div>
      <div ref={scope} className="relative w-fit">
        <input
          ref={field}
          aria-labelledby={label}
          aria-invalid={state === 'wrong' || undefined}
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          readOnly={state === 'checking' || done}
          onChange={(e) => change(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="absolute inset-0 z-10 w-full cursor-text text-transparent caret-transparent opacity-0 outline-none"
        />
        <div aria-hidden className="flex gap-1.5">
          {Array.from({ length: 6 }, (_, i) => {
            const c = code[i], here = focused && !done && (state === 'wrong' ? true : i === at)
            return (
              <span
                key={i}
                style={{ transitionDelay: done ? `${i * 30}ms` : undefined, animationDelay: state === 'checking' ? `${i * 70}ms` : undefined }}
                className={cn('nums grid h-11 w-10 place-items-center rounded-[10px] bg-surface text-[19px] font-semibold transition-[background-color,box-shadow,color] duration-150 max-sm:w-[38px]', i === 3 && 'ml-2',
                  done ? 'bg-ok-soft text-ok' : state === 'wrong' ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : here ? 'bg-live-soft shadow-[inset_0_0_0_2px_var(--live-line)]' : 'shadow-[inset_0_0_0_1px_var(--line-2)]',
                  state === 'checking' && 'code-wait')}
              >
                {c !== undefined && <span key={c + i} className="code-digit">{c}</span>}
              </span>
            )
          })}
        </div>
      </div>
      <div className="mt-2 h-5 text-[13px]">
        <Swap id={state}>
          <span role={state === 'wrong' ? 'alert' : undefined} className={cn('flex items-center gap-1.5', state === 'wrong' ? 'text-bad' : done ? 'text-ok' : 'text-ink-3')}>
            {state === 'wrong' ? why : state === 'checking' ? 'Checking' : done ? <><Check className="size-3.5" strokeWidth={3} />That’s the one</> : '\u00a0'}
          </span>
        </Swap>
      </div>
    </div>
  )
}
