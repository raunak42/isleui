'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight } from 'lucide-react'
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease, move } from './lib/motion'
import { useStill } from './lib/still'

type Link = { label: string; href: string }
export type NavLink = Link & { /** A few words under it in the phone menu. */ note?: string }
type Props = {
  brand: { name: string; href: string; mark?: ReactNode }
  /** Links to `#section` ids are followed as you scroll: the one you’re reading is marked. */
  links: NavLink[]
  signIn: Link
  primary: Link
  /** Something worth seeing, at the foot of the phone menu. */
  news?: { label: string; title: string; href: string }
  /** The element that scrolls, if it isn’t the window. */
  scroller?: RefObject<HTMLElement | null>
}

const FULL_W = 1200, NARROW = 768
const focusable = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * A site header that gathers itself up as you scroll. At the top it is just the page’s own top line, with nothing
 * behind it. As you scroll, the bar draws in from the edges into a floating island of frosted glass, following
 * your finger rather than snapping at some threshold. A soft key sits under the section you’re reading and slides
 * along as you pass from one to the next, which most headers leave out. On a phone the island unrolls downward
 * into the menu, with big, easy links and the two things to do within reach of a thumb.
 */
export function EdgeHeader({ brand, links, signIn, primary, news, scroller }: Props) {
  const id = useId()
  const root = useRef<HTMLElement>(null)
  const sides = useRef<(HTMLDivElement | null)[]>([])
  const row = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLAnchorElement | null)[]>([])
  const menuButton = useRef<HTMLButtonElement>(null)
  const still = useStill()
  const [box, setBox] = useState({ w: 1040, compact: 760, view: 720, narrow: false })
  const [open, setOpen] = useState(false)
  const [here, setHere] = useState(-1)
  /* How wide the full row needs to be. Below that, it’s the phone layout, whatever the breakpoint says. */
  const need = useRef(0)
  const narrow = box.narrow

  /* How far the bar has gathered: 0 at the very top, 1 once you’ve scrolled a little way. */
  const { scrollY } = useScroll(scroller ? { container: scroller } : undefined)
  const raw = useTransform(scrollY, [0, 110], [0, 1], { clamp: true })
  const eased = useSpring(raw, { stiffness: 420, damping: 46, restDelta: 0.0005 })
  const opened = useMotionValue(0)
  const p = useTransform(() => Math.max(eased.get(), opened.get()))

  const pad = narrow ? 20 : 40, inset = narrow ? 8 : 12
  const tall = narrow ? 64 : 72, short = narrow ? 52 : 56
  const wide = Math.min(box.w, FULL_W + pad * 2)
  /* With less motion asked for, the bar keeps its place and size and only its glass fades in. */
  const k = (v: number) => (still ? 0 : v)
  const width = useTransform(p, (v) => wide + (box.compact - wide) * k(v))
  const height = useTransform(p, (v) => tall + (short - tall) * k(v))
  const y = useTransform(p, (v) => inset * k(v))
  const padL = useTransform(p, (v) => pad + ((narrow ? 14 : 18) - pad) * k(v))
  const padR = useTransform(p, (v) => pad + (8 - pad) * k(v))
  const radius = useTransform(p, (v) => (short / 2) * k(v))
  const glass = useTransform(p, [0, 0.6], [0, 1])

  /* The island is exactly as wide as what’s in it, with the links kept dead center. */
  useLayoutEffect(() => {
    const measure = () => {
      const w = root.current?.clientWidth ?? 1040
      const [l, r] = sides.current.map((s) => s?.scrollWidth ?? 0)
      const mid = row.current?.scrollWidth ?? 0
      if (row.current) need.current = Math.max(l, r) * 2 + mid + 48 + 80
      const thin = w < Math.max(NARROW, need.current)
      const compact = thin ? w - 16 : Math.min(w - 24, Math.max(l, r) * 2 + mid + 48 + 18 + 8)
      const view = scroller?.current?.clientHeight ?? innerHeight
      setBox((b) => (b.w === w && b.compact === compact && b.view === view && b.narrow === thin ? b : { w, compact, view, narrow: thin }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    if (root.current) watch.observe(root.current)
    sides.current.forEach((s) => s && watch.observe(s))
    if (scroller?.current) watch.observe(scroller.current)
    addEventListener('resize', measure)
    return () => { watch.disconnect(); removeEventListener('resize', measure) }
  }, [scroller, narrow])

  /* Which section is under the header right now. */
  const spy = () => {
    const top = (scroller?.current?.getBoundingClientRect().top ?? 0) + tall + 32
    let found = -1
    links.forEach((l, i) => {
      const el = l.href.startsWith('#') && l.href.length > 1 ? document.getElementById(l.href.slice(1)) : null
      if (el && el.getBoundingClientRect().top <= top) found = i
    })
    setHere(found)
  }
  useMotionValueEvent(scrollY, 'change', spy)
  useEffect(spy, [])

  /* The key under the current link: it appears where it is, then slides from link to link. */
  const keyX = useMotionValue(0), keyW = useMotionValue(0)
  const keyOn = useRef(false)
  useLayoutEffect(() => {
    const el = items.current[here]
    if (!el || narrow) { keyOn.current = false; return }
    if (!keyOn.current || still) { keyX.jump(el.offsetLeft); keyW.jump(el.offsetWidth) }
    else { animate(keyX, el.offsetLeft, move); animate(keyW, el.offsetWidth, move) }
    keyOn.current = true
  }, [here, narrow, still, box.w, keyX, keyW])

  /* The menu borrows the island’s look while it’s open, even at the very top of the page. */
  useEffect(() => {
    const c = animate(opened, open ? 1 : 0, still ? { duration: 0 } : { duration: 0.3, ease })
    return () => c.stop()
  }, [open, still, opened])
  useEffect(() => { if (!narrow) setOpen(false) }, [narrow])
  useEffect(() => {
    if (!open) return
    const el = scroller?.current ?? document.documentElement
    const before = el.style.overflow
    el.style.overflow = 'hidden'
    return () => { el.style.overflow = before }
  }, [open, scroller])

  const go = (href: string, e?: React.MouseEvent) => {
    if (!href.startsWith('#')) return
    const target = href.length > 1 ? document.getElementById(href.slice(1)) : null
    if (href.length > 1 && !target) return
    e?.preventDefault()
    const area = scroller?.current
    const from = area ? area.getBoundingClientRect().top - area.scrollTop : -scrollY.get()
    const top = target ? Math.max(0, target.getBoundingClientRect().top - from - short - inset - 20) : 0
    ;(area ?? window).scrollTo({ top, behavior: still ? 'auto' : 'smooth' })
    history.pushState(null, '', href.length > 1 ? href : location.pathname + location.search)
    /* Keyboard and screen reader users land where they asked to go, not back at the top of the page. */
    if (target) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }
  }
  const follow = (href: string) => (e: React.MouseEvent) => {
    if (!open) return go(href, e)
    if (!href.startsWith('#')) return setOpen(false)
    e.preventDefault()
    setOpen(false)
    /* Let the page scroll again first. */
    requestAnimationFrame(() => go(href))
  }

  const close = (focusButton = true) => { setOpen(false); if (focusButton) menuButton.current?.focus() }
  const trap = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key !== 'Tab') return
    const all = [...(root.current?.querySelectorAll<HTMLElement>(focusable) ?? [])].filter((el) => el.offsetParent !== null)
    const first = all[0], last = all[all.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  const sheetH = Math.max(420, box.view - inset * 2)

  return (
    <Kit>
      <header ref={root} onKeyDown={trap} className="sticky top-0 z-40 flex justify-center" style={{ height: tall }}>
        {/* The page steps back while the menu is open. A tap on it closes the menu. */}
        <AnimatePresence>
          {open && (
            <motion.div
              key="scrim"
              aria-hidden
              onClick={() => close(false)}
              className="absolute inset-x-0 top-0 bg-[oklch(0.2_0.02_160/0.22)] backdrop-blur-[3px] dark:bg-[oklch(0_0_0/0.45)]"
              style={{ height: box.view }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.3, ease } }}
              exit={{ opacity: 0, transition: { duration: 0.24, ease } }}
            />
          )}
        </AnimatePresence>
        <motion.div className="relative isolate shrink-0" style={{ width, height, y }}>
          {/* The glass. It fades in as the bar draws in, so at the top there’s nothing between you and the page. */}
          <motion.div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[color-mix(in_oklab,var(--surface)_74%,transparent)] shadow-[var(--shadow-2),inset_0_1px_0_oklch(1_0_0/0.55)] backdrop-blur-xl backdrop-saturate-150 dark:bg-[color-mix(in_oklab,var(--raised)_70%,transparent)] dark:shadow-[var(--shadow-2),inset_0_1px_0_oklch(1_0_0/0.07)]"
            style={{ opacity: glass, borderRadius: radius }}
          />

          <AnimatePresence>
            {open && (
              <motion.div
                key="sheet"
                id={`${id}-menu`}
                className="absolute inset-x-0 top-0 -z-10 overflow-hidden rounded-[26px] bg-surface shadow-3 dark:bg-raised"
                style={{ height: sheetH }}
                initial={still ? { opacity: 0 } : { clipPath: `inset(0px 0px ${sheetH - short}px 0px round ${short / 2}px)` }}
                animate={still ? { opacity: 1 } : { clipPath: `inset(0px 0px 0px 0px round 26px)` }}
                exit={still ? { opacity: 0 } : { clipPath: `inset(0px 0px ${sheetH - short}px 0px round ${short / 2}px)`, transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] } }}
                transition={{ duration: 0.46, ease }}
              >
                <nav aria-label="Menu" className="flex h-full flex-col px-5 pb-5" style={{ paddingTop: short + 20 }}>
                  <ul className="-mx-2">
                    {links.map((l, i) => (
                      <motion.li
                        key={l.href}
                        initial={still ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease, delay: 0.1 + i * 0.035 } }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      >
                        <a
                          href={l.href}
                          onClick={follow(l.href)}
                          aria-current={i === here ? 'location' : undefined}
                          className="press group flex items-center gap-3 rounded-2xl px-2 py-2.5 [--press-to:0.98] hover:bg-hover"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2.5 text-[26px] leading-8 font-semibold tracking-[-0.025em]">
                              {l.label}
                              {i === here && <span aria-hidden className="size-1.5 rounded-full bg-ink-3" />}
                            </span>
                            {l.note && <span className="block truncate text-[13px] text-ink-3">{l.note}</span>}
                          </span>
                          <ArrowRight aria-hidden className="size-4.5 shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </a>
                      </motion.li>
                    ))}
                  </ul>

                  <motion.div
                    className="mt-auto pt-6"
                    initial={still ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease, delay: 0.1 + links.length * 0.035 + 0.04 } }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  >
                    {news && (
                      <a href={news.href} onClick={follow(news.href)} className="press group mb-4 flex items-center gap-3 rounded-2xl bg-sunken p-3.5 shadow-[inset_0_0_0_1px_var(--line)] [--press-to:0.98]">
                        <span className="shrink-0 rounded-full bg-ok-soft px-2 py-0.5 text-[12px] font-semibold text-ok">{news.label}</span>
                        <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{news.title}</span>
                        <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </a>
                    )}
                    <div className="grid grid-cols-2 gap-2.5">
                      <a href={signIn.href} onClick={follow(signIn.href)} className="press grid h-12 place-items-center rounded-full bg-raised text-[15px] font-semibold shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)] dark:bg-[color-mix(in_oklab,var(--raised),white_6%)]">{signIn.label}</a>
                      <a href={primary.href} onClick={follow(primary.href)} className="press grid h-12 place-items-center rounded-full bg-ink text-[15px] font-semibold text-surface hover:bg-ink/88">{primary.label}</a>
                    </div>
                  </motion.div>
                </nav>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div className="grid h-full grid-cols-[1fr_auto_1fr] items-center" style={{ paddingLeft: padL, paddingRight: padR }}>
            <div ref={(el) => { sides.current[0] = el }} className="flex min-w-0 items-center justify-self-start">
              <a href={brand.href} onClick={follow(brand.href)} className="press -mx-1.5 flex items-center gap-2.5 rounded-full px-1.5 py-1 text-[16px] font-semibold tracking-[-0.015em] whitespace-nowrap">
                {brand.mark}
                {brand.name}
              </a>
            </div>

            {narrow ? <div /> : (
              <nav aria-label="Main">
                <div ref={row} className="relative flex items-center gap-0.5">
                  <motion.span
                    aria-hidden
                    className="absolute top-0 left-0 h-9 rounded-full bg-raised shadow-1 transition-opacity duration-200 dark:bg-[color-mix(in_oklab,var(--raised),white_7%)]"
                    style={{ x: keyX, width: keyW, opacity: here >= 0 ? 1 : 0 }}
                  />
                  {links.map((l, i) => (
                    <a
                      key={l.href}
                      ref={(el) => { items.current[i] = el }}
                      href={l.href}
                      onClick={follow(l.href)}
                      aria-current={i === here ? 'location' : undefined}
                      className={cn('relative grid h-9 place-items-center rounded-full px-3.5 text-[14px] font-medium whitespace-nowrap transition-colors duration-150', i === here ? 'text-ink' : 'text-ink-2 hover:text-ink')}
                    >
                      {l.label}
                    </a>
                  ))}
                </div>
              </nav>
            )}

            <div ref={(el) => { sides.current[1] = el }} className="flex items-center justify-self-end gap-1.5">
              {!narrow && <a href={signIn.href} className="press grid h-10 place-items-center rounded-full px-3.5 text-[14px] font-medium whitespace-nowrap text-ink-2 transition-colors duration-150 hover:bg-hover hover:text-ink">{signIn.label}</a>}
              <a
                href={primary.href}
                tabIndex={open ? -1 : undefined}
                aria-hidden={open || undefined}
                className={cn('press group flex items-center gap-1.5 rounded-full bg-ink font-semibold whitespace-nowrap text-surface transition-[opacity,background-color] duration-200 hover:bg-ink/88', narrow ? 'h-9 px-3.5 text-[13.5px]' : 'h-10 px-4 text-[14px]', open && 'pointer-events-none opacity-0')}
              >
                {primary.label}
                {!narrow && <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />}
              </a>
              {narrow && (
                <button
                  ref={menuButton}
                  type="button"
                  aria-expanded={open}
                  aria-controls={`${id}-menu`}
                  aria-label={open ? 'Close menu' : 'Open menu'}
                  onClick={() => setOpen((o) => !o)}
                  className="press relative grid size-10 place-items-center rounded-full transition-colors duration-150 hover:bg-hover"
                >
                  {[-1, 1].map((s) => (
                    <motion.span
                      key={s}
                      aria-hidden
                      className="absolute h-[1.75px] w-[18px] rounded-full bg-ink"
                      initial={false}
                      animate={open ? { y: 0, rotate: 45 * s } : { y: 3.5 * s, rotate: 0 }}
                      transition={still ? { duration: 0 } : { duration: 0.32, ease }}
                    />
                  ))}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      </header>
    </Kit>
  )
}
