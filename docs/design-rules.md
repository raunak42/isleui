# Design rules

These are the rules the components were built with, written for your AI tool to follow when it builds the rest of your app.

## Before you design a screen

Read this first, then the topic you need: motion, layout, type, color, copy, states, forms, access.

1. Search the components before building a screen by hand (search_components). The hard ones (schedules, quotes, approvals, invoices, chat, agent status) already handle the cases people forget.
2. One screen, one job. Say the job in a sentence before you lay anything out. Everything that doesn't serve it goes lower, into a menu, or away.
3. Use the tokens, never raw values: colors from --ink, --ink-2, --ink-3, --bg, --surface, --raised, --sunken, --line; status from --ok, --warn, --bad, --info and their -soft partners; shadows --shadow-1/2/3; easing --ease-out. They switch for dark mode on their own.
4. Real content, not lorem ipsum: real-length names, a long one, an empty one, a number with four digits. Design for the worst case, then the usual one.
5. Every state is part of the design: loading, empty, error, one item, a thousand items, no permission, offline. Draw them before you call it done.
6. Check it at 390px and at 1440px, in light and dark, with the keyboard only.
7. What makes an app look AI-made: purple-to-blue gradients, glowing cards, every heading centered, emoji in headings, three identical feature cards, gray text on gray, everything rounded the same large amount, motion on everything. Don't.

## Motion

Motion explains a change. If it doesn't explain anything, leave it out.

- When one thing replaces another, the old one leaves first and fast (80 to 120ms, fade with at most a few px of travel), and the new one arrives a moment later (60 to 80ms delay, 200 to 300ms, at most about 14px of travel). Never let both show through each other: that double exposure is the most common way a UI looks broken.
- Let the container carry the movement: a panel that changes size animates its size, and the content inside swaps cleanly. Never scale or stretch text; animate its position only (in Motion for React, layout="position" on anything with text in it).
- An object that moves keeps its shape. If it must change size on the way, fold it to something with no text, move that, and open it at the destination.
- Things that enter from a direction leave the way they would logically go: a sheet goes back down, a toast goes back where it came from.
- Ease out for things arriving and responding (var(--ease-out)); ease in only for things leaving for good. Springs for things the hand moves; durations for things the app moves.
- Fast is 150 to 250ms for small things, 300 to 450ms for big ones. Anything over 500ms needs a reason.
- When many things change at once, stagger them by 20 to 40ms so the eye can follow, and cap the total under 400ms.
- When input comes faster than an animation can finish (fast scrolling, spinning, typing), keep up by doing less: cut the old animation, skip intermediate states, never queue them.
- No blur in transitions, no fades on text the user is reading, nothing that moves by itself near something the user is trying to press.
- Respect prefers-reduced-motion: replace movement with an instant change or a short fade. Nothing should depend on the animation to make sense.

## Layout and spacing

- Spacing on a 4px grid: 4, 8, 12, 16, 24, 32, 48, 64, 96. Related things close together, unrelated things far apart. If everything has the same gap, nothing is grouped.
- Align to edges, not to centers, unless the whole thing is a single centered statement. One left edge per column; text, inputs and buttons in a group share it.
- Line length 50 to 75 characters for reading text. Wider screens get more margin, not longer lines.
- One primary action per view, visibly heavier than the others. Secondary actions are quieter (soft or text buttons), destructive ones are separated and confirmed or undoable.
- Nothing moves while the user is reading or about to press it: reserve space for images, loading content, error messages and late-arriving data. A layout shift under the pointer is a bug.
- Hit targets at least 40px (44px on touch), even when the visible control is smaller.
- Cards are for things that can be picked, moved or opened. Don't wrap every section in a card; use space and a heading instead.
- Radius: small things small (6 to 8px), containers larger (12 to 16px), the whole app the same family. Nested radii shrink by the padding between them.
- Sticky headers and bars must not cover what the user just scrolled to: use scroll-margin-top on anchors.

## Type

- One family is enough; two at most. Hierarchy comes from size, weight and color, not from more fonts.
- A clear scale with few steps, such as 13, 15, 17, 20, 24, 32, 44. Body text 15 to 17px; never under 13px for anything a person needs to read.
- Big headings get tighter letter spacing (about -0.03em to -0.05em) and tighter line height (1.05 to 1.15). Body text 1.45 to 1.6.
- Use --ink for what matters, --ink-2 for supporting text, --ink-3 only for hints. Don't make secondary text so light it fails contrast.
- Numbers that change or line up (prices, times, counts) use tabular figures (font-variant-numeric: tabular-nums).
- Sentence case for headings, buttons and labels. No all-caps paragraphs; short all-caps labels need letter spacing.
- text-wrap: balance for headings, pretty for paragraphs. Don't let a single word sit alone on the last line of a heading.

## Color

- Mostly neutral. Color is for meaning (status, selection, the one primary action) and for one brand accent, not for decoration on every element.
- Status colors mean status only: --ok for done, --warn for needs attention, --bad for failed or destructive, --info for neutral news. Always pair them with an icon or a word, never color alone.
- Soft fills (--ok-soft and friends) for backgrounds, the strong color for text and icons on them.
- Contrast: 4.5:1 for body text, 3:1 for large text and for the edges of controls. Check dark mode separately; don't just invert.
- Dark mode is its own palette: surfaces get lighter as they come forward (--bg, --surface, --raised), shadows mostly disappear, and lines carry the separation.
- Gradients only with a reason (a brand moment, a photo-like background), never behind body text, never purple-to-blue by default.

## Words

- Say what happens, in the user's words. "Save changes", not "Submit". "Delete 3 invoices", not "Confirm".
- Buttons are verbs; headings are nouns or short plain sentences.
- Errors say what went wrong and what to do next, without blame: "The card was declined. Try another card or call your bank." Not "Error 402" or "Oops!".
- Empty states say what will be here and offer the first step.
- Numbers and dates the way people say them: "Tue 14 Jan, 9:30", "2 hours ago", "$1,240". Not ISO strings.
- Short. Cut "please", "simply", "just", "successfully". No exclamation marks in UI, no emoji in headings.
- Never fake urgency or hide the way out: canceling, unsubscribing and declining are as easy to find as their opposites.

## States

- Loading: a skeleton in the exact shape of what's coming, shown only after about 300ms so fast loads don't flash. Keep old content visible while new content loads in place.
- Empty: explain what goes here, show the first action, and if possible a preview of how it looks when filled.
- Error: keep what the user typed, explain in plain words, offer a retry. Errors next to the thing that failed, not only in a toast.
- Success: confirm quietly and in place (a check, a changed label, a short toast with Undo). Prefer undo to "are you sure?" for anything reversible.
- Partial: when one of many things fails, the others still go through, and the failed one stays selected to try again.
- Disabled controls say why they're disabled (a tooltip or a line of text), or don't disable them and explain on press.
- Optimistic updates for small actions (toggle, like, rename); roll back with a message if the server says no.

## Forms

- One column. Labels above fields, always visible; placeholders are examples, never the label.
- Ask only for what you need now. Group related fields, and say why for anything personal.
- Validate on blur or submit, not on every keystroke; once a field has an error, clear it as soon as it's fixed.
- The right input for the data: type="email", inputmode="numeric", autocomplete attributes, a date picker that also accepts typing.
- The submit button says what will happen and stays enabled; on press, show progress on the button itself and prevent double submits.
- Long forms: save as they go, show progress, let people come back.

## Access

- Everything works with the keyboard alone, in a sensible order, with a visible focus ring (focus-visible, 2px, offset).
- Real elements: button for actions, a for navigation, label for inputs, headings in order. Use ARIA only when no element does the job.
- Icon-only buttons have an aria-label. Images that carry meaning have alt text; decorative ones have alt="".
- Dialogs trap focus, close on Escape, and return focus to what opened them. Live changes are announced (aria-live polite).
- Don't rely on hover: anything shown on hover is also reachable by focus and by touch.
- Respect prefers-reduced-motion and prefers-color-scheme, and let text scale to 200% without breaking the layout.
