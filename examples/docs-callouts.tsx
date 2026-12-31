'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Callout, openAllCallouts, useFoldedCount } from '../components/docs-callouts'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const P = ({ children }: { children: React.ReactNode }) => <p className="text-[15px] leading-[26px] text-pretty text-ink-2">{children}</p>

const C = ({ children }: { children: React.ReactNode }) => <code className="rounded-[5px] bg-sunken px-[5px] py-px font-mono text-[13px] text-ink shadow-[inset_0_0_0_1px_var(--line)]">{children}</code>

export const Demo = () => {
  const folded = useFoldedCount()
  return (
    <Kit>
    <article className="w-full max-w-[680px] rounded-[28px] bg-surface px-5 pt-7 pb-6 shadow-1 sm:px-9 sm:pt-9 sm:pb-7">
      <p className="text-[13px] text-ink-3">Sundew docs · Keys</p>
      <h2 className="mt-1.5 text-[clamp(26px,3.4vw,32px)] leading-[1.1] font-semibold tracking-[-0.025em]">Rotating an API key</h2>
      <div className="mt-6 flex flex-col gap-5">
        <P>Make a new key, move your servers onto it, then delete the old one. Both keys work while you switch, so nothing has to go down.</P>
        <Callout kind="note" id="keys-scope" title="A new key starts with the same access as the old one." text="same access v1">
          You can narrow it afterwards in <strong className="font-medium text-ink">Settings, Keys</strong>. Widening access always needs an owner.
        </Callout>
        <P>Deploy the new key to every server before you delete anything. The dashboard shows when each key was last used, so you can see the old one go quiet.</P>
        <Callout kind="warning" title="Deleting a key can’t be undone.">
          Anything still using it starts getting <C>401</C> straight away. Wait until the old key shows no use for a full day.
        </Callout>
        <Callout kind="tip" id="keys-overlap" title="Give the old key an end date instead of deleting it." text="end date v1">
          Set <C>expires_at</C> a week out and it stops working on its own, after you’ve had time to notice anything you missed.
        </Callout>
      </div>
      <div className="mt-6 flex h-8 items-center justify-between border-t border-line pt-5 text-[13px] text-ink-3">
        <span>Updated 3 December 2026</span>
        {folded > 0 && (
          <button type="button" onClick={openAllCallouts} className="press rounded-md px-1.5 py-1 text-ink-2 hover:bg-hover hover:text-ink">
            Open {folded} folded {folded === 1 ? 'note' : 'notes'}
          </button>
        )}
      </div>
    </article>
    </Kit>
  )
}
