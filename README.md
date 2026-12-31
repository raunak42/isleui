# Isle UI

Isle UI is a library of React components for the screens most apps need, from menus and sign-in to settings, billing, AI chat and developer tools. They're written for React 19 and Tailwind CSS 4 and install through the shadcn registry, so the code is copied into your project and is yours to change. This repo holds 101 of them, free under the MIT license, and more are added regularly. The rest of the library is paid and lives at https://isleui.vercel.app.

## Install one

You need React 19, Tailwind CSS 4 and a project set up for shadcn. If it isn't yet, run `npx shadcn@latest init` first. Then add a component by its address:

```bash
npx shadcn@latest add https://isleui.vercel.app/r/date-range.json
```

The files land in `components/isle`, with a working example beside them in `components/isle/examples`. The installer also adds the colors and a few utilities to your stylesheet. Dark mode follows a `dark` class or `data-theme="dark"` on `<html>`.

To copy the files by hand instead:

1. Put what's in `components/` into `components/isle` in your project. The files import each other with relative paths, so nothing needs changing.
2. Install what they use: `npm install clsx lucide-react motion tailwind-merge`.
3. Add `styles/isle.css` to your main stylesheet, after `@import "tailwindcss"`.

The examples in `examples/` import from `../components/`. In your project they would sit in `components/isle/examples` and import from `../`.

## Use it with your AI tool

The site runs an MCP server, so your coding tool can search the components, read their code and follow the same design rules. For Claude Code:

```bash
claude mcp add --transport http isle https://isleui.vercel.app/mcp
```

For Cursor, put this in `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "isle": { "url": "https://isleui.vercel.app/mcp" }
  }
}
```

The rules are also in [docs/design-rules.md](docs/design-rules.md), to paste into whatever your tool reads.

## Components

- [Everyday](#everyday) (9)
- [AI](#ai) (7)
- [Inside the app](#inside-the-app) (66)
- [For developers](#for-developers) (10)
- [Marketing](#marketing) (9)

## Everyday

### Command menu

<a href="https://isleui.vercel.app/components/command-menu"><img src="previews/command-menu.webp" width="360" alt="Command menu"></a>

Say what you want in one go. It asks for the rest, and tells you what Enter will do.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/command-menu.json
```

[Live page](https://isleui.vercel.app/components/command-menu)

### Date range

<a href="https://isleui.vercel.app/components/date-range"><img src="previews/date-range.webp" width="360" alt="Date range"></a>

Type it the way you’d say it, or take hold of either end, or the middle.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/date-range.json
```

[Live page](https://isleui.vercel.app/components/date-range)

### People picker

<a href="https://isleui.vercel.app/components/people-picker"><img src="previews/people-picker.webp" width="360" alt="People picker"></a>

Paste a list of names and it works out who’s who.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/people-picker.json
```

[Live page](https://isleui.vercel.app/components/people-picker)

### Notifications

<a href="https://isleui.vercel.app/components/toaster"><img src="previews/toaster.webp" width="360" alt="Notifications"></a>

Point at them and every clock stops. Problems never time out.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/toaster.json
```

[Live page](https://isleui.vercel.app/components/toaster)

### Action menu

<a href="https://isleui.vercel.app/components/action-menu"><img src="previews/action-menu.webp" width="360" alt="Action menu"></a>

Press, slide and let go in one move. Deleting asks once more, right where you are.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/action-menu.json
```

[Live page](https://isleui.vercel.app/components/action-menu)

### Sheet

<a href="https://isleui.vercel.app/components/sheet"><img src="previews/sheet.webp" width="360" alt="Sheet"></a>

Follows your finger exactly, then lands where you were throwing it.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/sheet.json
```

[Live page](https://isleui.vercel.app/components/sheet)

### File drop

<a href="https://isleui.vercel.app/components/file-drop"><img src="previews/file-drop.webp" width="360" alt="File drop"></a>

Counts what you’re holding before you let go, and says why it refuses something.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/file-drop.json
```

[Live page](https://isleui.vercel.app/components/file-drop)

### Code input

<a href="https://isleui.vercel.app/components/code-input"><img src="previews/code-input.webp" width="360" alt="Code input"></a>

Get it wrong and your digits stay, so you can fix just one.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/code-input.json
```

[Live page](https://isleui.vercel.app/components/code-input)

### Trend chart

<a href="https://isleui.vercel.app/components/trend-chart"><img src="previews/trend-chart.webp" width="360" alt="Trend chart"></a>

Drag across any stretch to total it and compare it with the time before.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/trend-chart.json
```

[Live page](https://isleui.vercel.app/components/trend-chart)

## AI

### Share a chat

<a href="https://isleui.vercel.app/components/ask-share"><img src="previews/ask-share.webp" width="360" alt="Share a chat"></a>

Before you share a chat, see the page exactly as others will, and the card it makes when pasted into a message.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/ask-share.json
```

[Live page](https://isleui.vercel.app/components/ask-share)

### Sentence rewrite

<a href="https://isleui.vercel.app/components/chat-rewrite"><img src="previews/chat-rewrite.webp" width="360" alt="Sentence rewrite"></a>

Pick any sentence in a letter and make just that one shorter, warmer or more formal.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/chat-rewrite.json
```

[Live page](https://isleui.vercel.app/components/chat-rewrite)

### Image queue

<a href="https://isleui.vercel.app/components/image-queue"><img src="previews/image-queue.webp" width="360" alt="Image queue"></a>

Every job shows its price before you press, holds those credits while it waits, and gives them back if it fails or you cancel.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/image-queue.json
```

[Live page](https://isleui.vercel.app/components/image-queue)

### Ghost text

<a href="https://isleui.vercel.app/components/make-ghost"><img src="previews/make-ghost.webp" width="360" alt="Ghost text"></a>

Writing help that offers the next words as soft gray ghost text you take one word at a time with Tab, all at once with →, or up to any word you click, and they ink in as you take them.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/make-ghost.json
```

[Live page](https://isleui.vercel.app/components/make-ghost)

### Clarifying choices

<a href="https://isleui.vercel.app/components/talk-clarify"><img src="previews/talk-clarify.webp" width="360" alt="Clarifying choices"></a>

When the assistant needs one answer before it can help, it asks one question and shows each answer as a choice you can see the shape of: every trip pace is a strip of colored beads across the day.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/talk-clarify.json
```

[Live page](https://isleui.vercel.app/components/talk-clarify)

### Study starters

<a href="https://isleui.vercel.app/components/talk-starters"><img src="previews/talk-starters.webp" width="360" alt="Study starters"></a>

An empty chat whose starters are the actual things you were just doing: the line you highlighted, the quiz question you got wrong, the note you left last night.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/talk-starters.json
```

[Live page](https://isleui.vercel.app/components/talk-starters)

### Tool call cards

<a href="https://isleui.vercel.app/components/talk-tools"><img src="previews/talk-tools.webp" width="360" alt="Tool call cards"></a>

What a coding assistant did, as quiet cards instead of a wall of logs: each says what it did in a few words, with one dot per test and a little map of the diff at a glance.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/talk-tools.json
```

[Live page](https://isleui.vercel.app/components/talk-tools)

## Inside the app

### Team invite

<a href="https://isleui.vercel.app/components/auth-invite"><img src="previews/auth-invite.webp" width="360" alt="Team invite"></a>

One face, one workspace, one button: you know who asked and what you’re joining at a glance, and the detail is a quiet line away.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/auth-invite.json
```

[Live page](https://isleui.vercel.app/components/auth-invite)

### Magic link wait

<a href="https://isleui.vercel.app/components/auth-magic-link"><img src="previews/auth-magic-link.webp" width="360" alt="Magic link wait"></a>

Says exactly what to search for, fixes a wrong address without starting over, and carries on by itself when the link is opened on another device.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/auth-magic-link.json
```

[Live page](https://isleui.vercel.app/components/auth-magic-link)

### Honest cancel

<a href="https://isleui.vercel.app/components/billing-cancel"><img src="previews/billing-cancel.webp" width="360" alt="Honest cancel"></a>

Canceling, said plainly: the first line tells you when it ends, and one short timeline shows what changes on that day, what is deleted and when, and what is kept for good.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/billing-cancel.json
```

[Live page](https://isleui.vercel.app/components/billing-cancel)

### Invoice desk

<a href="https://isleui.vercel.app/components/billing-invoices"><img src="previews/billing-invoices.webp" width="360" alt="Invoice desk"></a>

Every invoice, found by saying what you want, like “unpaid” or “march over 200”.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/billing-invoices.json
```

[Live page](https://isleui.vercel.app/components/billing-invoices)

### Waiting buttons

<a href="https://isleui.vercel.app/components/bit-button"><img src="previews/bit-button.webp" width="360" alt="Waiting buttons"></a>

Buttons that say what they’re doing while they work, at exactly the same width, so nothing beside them moves.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/bit-button.json
```

[Live page](https://isleui.vercel.app/components/bit-button)

### Copy that shows

<a href="https://isleui.vercel.app/components/bit-copy"><img src="previews/bit-copy.webp" width="360" alt="Copy that shows"></a>

Copy buttons for a command, a key and a link, where the text you just took lights up left to right in the selection color, so you see exactly what’s on your clipboard.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/bit-copy.json
```

[Live page](https://isleui.vercel.app/components/bit-copy)

### Sliding segments

<a href="https://isleui.vercel.app/components/bit-segmented"><img src="previews/bit-segmented.webp" width="360" alt="Sliding segments"></a>

Segmented controls in a sowing plan, switching the week, what’s left to sow and list or board.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/bit-segmented.json
```

[Live page](https://isleui.vercel.app/components/bit-segmented)

### Sliders with give

<a href="https://isleui.vercel.app/components/bit-slider"><img src="previews/bit-slider.webp" width="360" alt="Sliders with give"></a>

Three sliders: a big bar whose words turn light exactly where the fill reaches and that stretches a little when you pull past the end, a fine one with the value riding above the knob, and one that’s pulled to set stops as you drag.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/bit-slider.json
```

[Live page](https://isleui.vercel.app/components/bit-slider)

### Honest switch

<a href="https://isleui.vercel.app/components/bit-toggle"><img src="previews/bit-toggle.webp" width="360" alt="Honest switch"></a>

A switch you can tap, drag or flick, whose knob stretches toward where it’s going and whose color follows it across.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/bit-toggle.json
```

[Live page](https://isleui.vercel.app/components/bit-toggle)

### Twelve at once

<a href="https://isleui.vercel.app/components/chart-grid"><img src="previews/chart-grid.webp" width="360" alt="Twelve at once"></a>

Twelve sparklines that share one scale and one cursor.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/chart-grid.json
```

[Live page](https://isleui.vercel.app/components/chart-grid)

### Layer on the floor

<a href="https://isleui.vercel.app/components/chart-layers"><img src="previews/chart-layers.webp" width="360" alt="Layer on the floor"></a>

A stacked area where any layer can be read on its own.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/chart-layers.json
```

[Live page](https://isleui.vercel.app/components/chart-layers)

### Honest goal ring

<a href="https://isleui.vercel.app/components/chart-target"><img src="previews/chart-target.webp" width="360" alt="Honest goal ring"></a>

A progress ring that knows what day it is.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/chart-target.json
```

[Live page](https://isleui.vercel.app/components/chart-target)

### Last week, lined up

<a href="https://isleui.vercel.app/components/chart-versus"><img src="previews/chart-versus.webp" width="360" alt="Last week, lined up"></a>

This week against last without doubling the bars: last week is only a notch on each bar.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/chart-versus.json
```

[Live page](https://isleui.vercel.app/components/chart-versus)

### Who’s going

<a href="https://isleui.vercel.app/components/club-events"><img src="previews/club-events.webp" width="360" alt="Who’s going"></a>

Group events with the faces of who’s going and the names you know.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/club-events.json
```

[Live page](https://isleui.vercel.app/components/club-events)

### Why it moved

<a href="https://isleui.vercel.app/components/data-kpi"><img src="previews/data-kpi.webp" width="360" alt="Why it moved"></a>

KPI tiles that open into how far ahead of last month each number is, day by day, with the gain from each plan or channel stacked underneath and any loss hanging below zero.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/data-kpi.json
```

[Live page](https://isleui.vercel.app/components/data-kpi)

### No results, next steps

<a href="https://isleui.vercel.app/components/find-empty"><img src="previews/find-empty.webp" width="360" alt="No results, next steps"></a>

When a search finds nothing, it drops like a stone and a ripple spreads out to what’s close by: the same search in another folder, one filter fewer, the word your team uses.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/find-empty.json
```

[Live page](https://isleui.vercel.app/components/find-empty)

### Counted filters

<a href="https://isleui.vercel.app/components/find-filters"><img src="previews/find-filters.webp" width="360" alt="Counted filters"></a>

Every filter says how many you’d get with what you’ve already chosen, and pointing at one previews it: what would go sinks back and the total rolls to the new number.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/find-filters.json
```

[Live page](https://isleui.vercel.app/components/find-filters)

### Search that shows why

<a href="https://isleui.vercel.app/components/find-why"><img src="previews/find-why.webp" width="360" alt="Search that shows why"></a>

Search as you type where every result says why it’s there: the letters in the title, a line from inside the note, what a teammate said in a comment, a tag, or just the initials.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/find-why.json
```

[Live page](https://isleui.vercel.app/components/find-why)

### Kind survey

<a href="https://isleui.vercel.app/components/form-survey"><img src="previews/form-survey.webp" width="360" alt="Kind survey"></a>

Three short questions, then a thank-you that tells the truth: your answers fold into a note that lands with the person who reads them, and you see who they go to next and whether anyone will write back.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/form-survey.json
```

[Live page](https://isleui.vercel.app/components/form-survey)

### Say when

<a href="https://isleui.vercel.app/components/form-when"><img src="previews/form-when.webp" width="360" alt="Say when"></a>

A date and time field you type the way you'd say it.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/form-when.json
```

[Live page](https://isleui.vercel.app/components/form-when)

### One-line address

<a href="https://isleui.vercel.app/components/input-address"><img src="previews/input-address.webp" width="360" alt="One-line address"></a>

Type or paste the whole address on one line and each part lifts out of it into its own field, while a small map glides to the door; it asks for a flat when the building has them and notices a postcode from another town.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/input-address.json
```

[Live page](https://isleui.vercel.app/components/input-address)

### Ink toolbar

<a href="https://isleui.vercel.app/components/input-format"><img src="previews/input-format.webp" width="360" alt="Ink toolbar"></a>

A formatting toolbar that floats just above your selection and never covers the words it acts on; bold thickens, a highlighter sweeps across line by line, links draw their underline, and Undo still works.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/input-format.json
```

[Live page](https://isleui.vercel.app/components/input-format)

### Paste people

<a href="https://isleui.vercel.app/components/input-people"><img src="previews/input-people.webp" width="360" alt="Paste people"></a>

Paste a list from anywhere and watch the text turn into people: it reads names and emails, folds duplicates into the one already there, and asks which Sam instead of guessing.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/input-people.json
```

[Live page](https://isleui.vercel.app/components/input-people)

### Kind quiz

<a href="https://isleui.vercel.app/components/learn-quiz"><img src="previews/learn-quiz.webp" width="360" alt="Kind quiz"></a>

A fill-the-gap question where the word you pick flies into the sentence, and when it’s wrong it stays there while a highlighter sweeps the words that gave the answer away and a short note says why, so a wrong answer still teaches you something and never feels like a buzzer.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/learn-quiz.json
```

[Live page](https://isleui.vercel.app/components/learn-quiz)

### Audio chapters

<a href="https://isleui.vercel.app/components/media-audio"><img src="previews/media-audio.webp" width="360" alt="Audio chapters"></a>

A chapter player whose waveform is drawn from the audio itself and sits on a little pond of its own reflection.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/media-audio.json
```

[Live page](https://isleui.vercel.app/components/media-audio)

### Video chapters

<a href="https://isleui.vercel.app/components/media-video"><img src="previews/media-video.webp" width="360" alt="Video chapters"></a>

A video player whose timeline opens into a strip of the film's own frames when you reach for it.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/media-video.json
```

[Live page](https://isleui.vercel.app/components/media-video)

### Setup done

<a href="https://isleui.vercel.app/components/moment-onboarded"><img src="previews/moment-onboarded.webp" width="360" alt="Setup done"></a>

The end of onboarding with one clear first move: each setup step is a quarter of a ring, finishing the last closes it as the gaps melt shut and a bead of light runs round once, then the checklist steps aside for three next things with the one we’d pick first raised.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/moment-onboarded.json
```

[Live page](https://isleui.vercel.app/components/moment-onboarded)

### Pages in words

<a href="https://isleui.vercel.app/components/nav-pages"><img src="previews/nav-pages.webp" width="360" alt="Pages in words"></a>

Pagination for a long list that tells you where you are the way a person would, “Late November 2024, about halfway back”, over a small chart of the whole list, so you can see its busy and quiet stretches and drag straight to one.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/nav-pages.json
```

[Live page](https://isleui.vercel.app/components/nav-pages)

### Setup steps

<a href="https://isleui.vercel.app/components/nav-stepper"><img src="previews/nav-stepper.webp" width="360" alt="Setup steps"></a>

A setup flow where every step says what it adds, and the thing you're setting up sits beside it with a labeled space for each piece.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/nav-stepper.json
```

[Live page](https://isleui.vercel.app/components/nav-stepper)

### Water tabs

<a href="https://isleui.vercel.app/components/nav-tabs"><img src="previews/nav-tabs.webp" width="360" alt="Water tabs"></a>

The tab marker is a small glass of water.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/nav-tabs.json
```

[Live page](https://isleui.vercel.app/components/nav-tabs)

### Teammate card

<a href="https://isleui.vercel.app/components/people-card"><img src="previews/people-card.webp" width="360" alt="Teammate card"></a>

Shows the sky over a teammate right now, says plainly whether they’re working and when a message would reach them, and offers to send it for the start of their day instead of the middle of their night.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/people-card.json
```

[Live page](https://isleui.vercel.app/components/people-card)

### Folding thread

<a href="https://isleui.vercel.app/components/people-thread"><img src="previews/people-thread.webp" width="360" alt="Folding thread"></a>

A long thread folds its middle into a small stack of paper with the faces of who wrote there, so the start and the end stay in view.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/people-thread.json
```

[Live page](https://isleui.vercel.app/components/people-thread)

### Important banner

<a href="https://isleui.vercel.app/components/ping-banner"><img src="previews/ping-banner.webp" width="360" alt="Important banner"></a>

An in-app banner for the one thing that matters today.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/ping-banner.json
```

[Live page](https://isleui.vercel.app/components/ping-banner)

### Needs you

<a href="https://isleui.vercel.app/components/ping-inbox"><img src="previews/ping-inbox.webp" width="360" alt="Needs you"></a>

A notification center split into the few things that need you, each with the one button that settles it, and the news, kept in a single pile you can fan open.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/ping-inbox.json
```

[Live page](https://isleui.vercel.app/components/ping-inbox)

### Notification preview

<a href="https://isleui.vercel.app/components/ping-prefs"><img src="previews/ping-prefs.webp" width="360" alt="Notification preview"></a>

Notification settings with the lock screen beside them.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/ping-prefs.json
```

[Live page](https://isleui.vercel.app/components/ping-prefs)

### Calm video

<a href="https://isleui.vercel.app/components/play-video"><img src="previews/play-video.webp" width="360" alt="Calm video"></a>

A video player whose controls keep out of the way.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/play-video.json
```

[Live page](https://isleui.vercel.app/components/play-video)

### Accessibility settings

<a href="https://isleui.vercel.app/components/prefs-access"><img src="previews/prefs-access.webp" width="360" alt="Accessibility settings"></a>

Accessibility settings that show their effect on a real note the moment you touch them.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/prefs-access.json
```

[Live page](https://isleui.vercel.app/components/prefs-access)

### Appearance picker

<a href="https://isleui.vercel.app/components/prefs-appearance"><img src="previews/prefs-appearance.webp" width="360" alt="Appearance picker"></a>

Light, dark, calm and high contrast shown on the whole app, sitting in its own room light.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/prefs-appearance.json
```

[Live page](https://isleui.vercel.app/components/prefs-appearance)

### Language and region

<a href="https://isleui.vercel.app/components/prefs-language"><img src="previews/prefs-language.webp" width="360" alt="Language and region"></a>

Language and region chosen separately, with a real reminder from your notes written and formatted the way you will see it.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/prefs-language.json
```

[Live page](https://isleui.vercel.app/components/prefs-language)

### Authenticator setup

<a href="https://isleui.vercel.app/components/safe-authenticator"><img src="previews/safe-authenticator.webp" width="360" alt="Authenticator setup"></a>

Two-step codes with one square to scan, six boxes for the code it gives back, and the key in groups of four for anyone who can’t scan.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/safe-authenticator.json
```

[Live page](https://isleui.vercel.app/components/safe-authenticator)

### Signed-in devices

<a href="https://isleui.vercel.app/components/safe-devices"><img src="previews/safe-devices.webp" width="360" alt="Signed-in devices"></a>

Where you’re signed in, each place shown as a small window lit with the sky there right now, so 3:42 am in Kyoto reads as night before you’ve read a word.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/safe-devices.json
```

[Live page](https://isleui.vercel.app/components/safe-devices)

### Recovery codes

<a href="https://isleui.vercel.app/components/safe-recovery"><img src="previews/safe-recovery.webp" width="360" alt="Recovery codes"></a>

Recovery codes on a paper slip that folds itself in half once you’ve downloaded, copied or printed it.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/safe-recovery.json
```

[Live page](https://isleui.vercel.app/components/safe-recovery)

### Work sign-in

<a href="https://isleui.vercel.app/components/safe-sso"><img src="previews/safe-sso.webp" width="360" alt="Work sign-in"></a>

Single sign-on that says where you’re going before it sends you there: once the part after the @ matches a company’s checked domain, the card takes on their color and shows the exact address of their sign-in page.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/safe-sso.json
```

[Live page](https://isleui.vercel.app/components/safe-sso)

### Delete workspace

<a href="https://isleui.vercel.app/components/settings-danger"><img src="previews/settings-danger.webp" width="360" alt="Delete workspace"></a>

Deleting a workspace, done honestly: it lists what goes, offers a copy first, with paper copies of what can come with you peeling off the list into the download, has you trace the name over a faint guide, then gives 30 days on a ruler to change your mind.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/settings-danger.json
```

[Live page](https://isleui.vercel.app/components/settings-danger)

### Notification grid

<a href="https://isleui.vercel.app/components/settings-notifications"><img src="previews/settings-notifications.webp" width="360" alt="Notification grid"></a>

Every event against every channel, which you drag across like a spreadsheet.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/settings-notifications.json
```

[Live page](https://isleui.vercel.app/components/settings-notifications)

### Account security

<a href="https://isleui.vercel.app/components/settings-security"><img src="previews/settings-security.webp" width="360" alt="Account security"></a>

Two-step, passkeys and signed-in devices under one plain sentence about what a stranger would need to get in, drawn beside it as panes of glass: setting up two-step frosts a second pane into place, and pointing at “Turn off” lifts it away before you commit.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/settings-security.json
```

[Live page](https://isleui.vercel.app/components/settings-security)

### Team and roles

<a href="https://isleui.vercel.app/components/settings-team"><img src="previews/settings-team.webp" width="360" alt="Team and roles"></a>

Paste a whole list of addresses: it sorts out repeats, people already here and slips in your own team’s domain, and each new person flies up from their chip into a seat on the bench, taking the free one first, then new seats that show what they add to the bill.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/settings-team.json
```

[Live page](https://isleui.vercel.app/components/settings-team)

### Path breadcrumb

<a href="https://isleui.vercel.app/components/shell-breadcrumb"><img src="previews/shell-breadcrumb.webp" width="360" alt="Path breadcrumb"></a>

Press the path and slide: it opens into a line of folders, the page shows each level as you pass it, and letting go takes you there.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/shell-breadcrumb.json
```

[Live page](https://isleui.vercel.app/components/shell-breadcrumb)

### App sidebar

<a href="https://isleui.vercel.app/components/shell-sidebar"><img src="previews/shell-sidebar.webp" width="360" alt="App sidebar"></a>

Collapse it and every count slides along the closing edge to land on its icon.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/shell-sidebar.json
```

[Live page](https://isleui.vercel.app/components/shell-sidebar)

### Document tabs

<a href="https://isleui.vercel.app/components/shell-tabs"><img src="previews/shell-tabs.webp" width="360" alt="Document tabs"></a>

Each tab fills like a small glass as you read, and coming back opens it at the same line with the paragraph you were on gently lit.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/shell-tabs.json
```

[Live page](https://isleui.vercel.app/components/shell-tabs)

### Sealed bag

<a href="https://isleui.vercel.app/components/shop-bag"><img src="previews/shop-bag.webp" width="360" alt="Sealed bag"></a>

A bag with the real total, tax for your ZIP and shipping included, before checkout.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/shop-bag.json
```

[Live page](https://isleui.vercel.app/components/shop-bag)

### Kept checkout

<a href="https://isleui.vercel.app/components/shop-checkout"><img src="previews/shop-checkout.webp" width="360" alt="Kept checkout"></a>

Checkout in one calm column that keeps what you type on the device, so a reload or a declined card never empties it, and never keeps the card.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/shop-checkout.json
```

[Live page](https://isleui.vercel.app/components/shop-checkout)

### Lily checklist

<a href="https://isleui.vercel.app/components/start-checklist"><img src="previews/start-checklist.webp" width="360" alt="Lily checklist"></a>

A setup list that already knows what you did at sign-up or in another tab: each step you finish lifts off as a petal and opens on a water lily, and the last one turns the flower once and lets a few petals drift.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/start-checklist.json
```

[Live page](https://isleui.vercel.app/components/start-checklist)

### Ghost chart

<a href="https://isleui.vercel.app/components/start-empty-chart"><img src="previews/start-empty-chart.webp" width="360" alt="Ghost chart"></a>

An empty chart that isn’t blank: a faint sample month sits under the way to fill it, and when you connect, your real days pour in from the left, washing the sample away as they go while the total counts up beside them.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/start-empty-chart.json
```

[Live page](https://isleui.vercel.app/components/start-empty-chart)

### Ghost list

<a href="https://isleui.vercel.app/components/start-empty-list"><img src="previews/start-empty-list.webp" width="360" alt="Ghost list"></a>

An empty list that shows misty examples of what will be there, fainter the deeper they go, and the first one is where you type: write a project the way you’d say it, and @names and dates hop out of the sentence into their places.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/start-empty-list.json
```

[Live page](https://isleui.vercel.app/components/start-empty-list)

### Import, stopped

<a href="https://isleui.vercel.app/components/state-error"><img src="previews/state-error.webp" width="360" alt="Import, stopped"></a>

An import that slows to a stop on the one bad row instead of failing the whole file, says what’s wrong in plain words, lets you fix the cell right there, offers to fix the others like it the same way, and carries on from exactly where it stopped.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/state-error.json
```

[Live page](https://isleui.vercel.app/components/state-error)

### Wet ink

<a href="https://isleui.vercel.app/components/state-offline"><img src="previews/state-offline.webp" width="360" alt="Wet ink"></a>

Anything the server doesn’t have yet is written in wet ink with a drop in the margin, kept on the device even if you close the tab, and when the connection comes back each line dries in reading order as it lands, so you can see exactly which words are safe.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/state-offline.json
```

[Live page](https://isleui.vercel.app/components/state-offline)

### Exact skeleton

<a href="https://isleui.vercel.app/components/state-skeleton"><img src="previews/state-skeleton.webp" width="360" alt="Exact skeleton"></a>

A playlist drawn exactly as it will look before any of it arrives, under one light that sweeps the whole card: each part fills in as its own data lands, the cover sharpens in its square, the first song’s sound rises out of a quiet murmur, and nothing moves a pixel.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/state-skeleton.json
```

[Live page](https://isleui.vercel.app/components/state-skeleton)

### Undo pocket

<a href="https://isleui.vercel.app/components/state-toasts"><img src="previews/state-toasts.webp" width="360" alt="Undo pocket"></a>

What you archive flies into the toast as a paper copy of itself and waits there, so ten archives make one pocket, not ten toasts, and any one of them can fly back to the exact place it left.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/state-toasts.json
```

[Live page](https://isleui.vercel.app/components/state-toasts)

### Kind returns

<a href="https://isleui.vercel.app/components/store-returns"><img src="previews/store-returns.webp" width="360" alt="Kind returns"></a>

A return in three taps, each answer folding to one line, that offers the right size first if the wrong one came, and ends with a paper slip and one code to show at the counter: no box, no printer.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/store-returns.json
```

[Live page](https://isleui.vercel.app/components/store-returns)

### Review summary

<a href="https://isleui.vercel.app/components/store-reviews"><img src="previews/store-reviews.webp" width="360" alt="Review summary"></a>

Reviews boiled down to the few things people actually say, each with a count, and the quotes behind every point with the exact words highlighted, so the summary can be checked.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/store-reviews.json
```

[Live page](https://isleui.vercel.app/components/store-reviews)

### Table to cards

<a href="https://isleui.vercel.app/components/table-cards"><img src="previews/table-cards.webp" width="360" alt="Table to cards"></a>

A table that follows its own width rather than the screen's, folding columns into a second line and then into cards with every field still there, and it keeps your sort and your place in the list as it changes.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/table-cards.json
```

[Live page](https://isleui.vercel.app/components/table-cards)

### Inline editing

<a href="https://isleui.vercel.app/components/table-edit"><img src="previews/table-edit.webp" width="360" alt="Inline editing"></a>

A spreadsheet-like table where each cell saves on its own, with a soft wash while it saves and a quiet tick when it lands, a clear retry when a save fails, and ⌘Z to step back through every change.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/table-edit.json
```

[Live page](https://isleui.vercel.app/components/table-edit)

### Sentence filter

<a href="https://isleui.vercel.app/components/table-filter"><img src="previews/table-filter.webp" width="360" alt="Sentence filter"></a>

Filters that read as a plain sentence, where every underlined word opens a choice showing how many rows each option leaves, and when nothing matches it names the part of the sentence that is in the way.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/table-filter.json
```

[Live page](https://isleui.vercel.app/components/table-filter)

### Activity feed

<a href="https://isleui.vercel.app/components/team-activity"><img src="previews/team-activity.webp" width="360" alt="Activity feed"></a>

Reads what everyone did while you were away as one sentence, piles one person’s repeated changes into a single line, and leaves out the ones that were changed and put back.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/team-activity.json
```

[Live page](https://isleui.vercel.app/components/team-activity)

### Mentions and tasks

<a href="https://isleui.vercel.app/components/team-mentions"><img src="previews/team-mentions.webp" width="360" alt="Mentions and tasks"></a>

While you write a note, one line under it says who will be told.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/team-mentions.json
```

[Live page](https://isleui.vercel.app/components/team-mentions)

## For developers

### Foldable callouts

<a href="https://isleui.vercel.app/components/docs-callouts"><img src="previews/docs-callouts.webp" width="360" alt="Foldable callouts"></a>

Notes, tips and warnings told apart by word, icon and color together, so they still read right in grayscale or to a screen reader.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/docs-callouts.json
```

[Live page](https://isleui.vercel.app/components/docs-callouts)

### Explained sample

<a href="https://isleui.vercel.app/components/docs-code"><img src="previews/docs-code.webp" width="360" alt="Explained sample"></a>

A code sample that explains itself a step at a time: point at a step and its lines light up while the rest steps back.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/docs-code.json
```

[Live page](https://isleui.vercel.app/components/docs-code)

### Honest contents

<a href="https://isleui.vercel.app/components/docs-toc"><img src="previews/docs-toc.webp" width="360" alt="Honest contents"></a>

A docs page whose contents tell you what’s on your screen, how much you’ve really read and how many minutes are left in each section.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/docs-toc.json
```

[Live page](https://isleui.vercel.app/components/docs-toc)

### Sign-in code email

<a href="https://isleui.vercel.app/components/mail-code"><img src="previews/mail-code.webp" width="360" alt="Sign-in code email"></a>

A sign-in code email you can use without opening: the code leads the subject, so the phone banner already shows it, and it says where the request came from.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/mail-code.json
```

[Live page](https://isleui.vercel.app/components/mail-code)

### Team invite email

<a href="https://isleui.vercel.app/components/mail-invite"><img src="previews/mail-invite.webp" width="360" alt="Team invite email"></a>

A team invite that reads like it came from the person: their note first, the faces already there, and which address it's for and until when.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/mail-invite.json
```

[Live page](https://isleui.vercel.app/components/mail-invite)

### Trial ending email

<a href="https://isleui.vercel.app/components/mail-trial"><img src="previews/mail-trial.webp" width="360" alt="Trial ending email"></a>

A trial-ending email that answers “what if I do nothing?” before it asks for anything: what they keep, what stops, and the price said once.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/mail-trial.json
```

[Live page](https://isleui.vercel.app/components/mail-trial)

### Weekly summary

<a href="https://isleui.vercel.app/components/mail-weekly"><img src="previews/mail-weekly.webp" width="360" alt="Weekly summary"></a>

A weekly summary that compares someone with their own usual week and ends on the last sentence they wrote, rather than a bigger number to chase.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/mail-weekly.json
```

[Live page](https://isleui.vercel.app/components/mail-weekly)

### Welcome email

<a href="https://isleui.vercel.app/components/mail-welcome"><img src="previews/mail-welcome.webp" width="360" alt="Welcome email"></a>

A welcome email where the first win happens in the inbox: replying with anything makes their first note, and it shows the reply turning into one.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/mail-welcome.json
```

[Live page](https://isleui.vercel.app/components/mail-welcome)

### Install block

<a href="https://isleui.vercel.app/components/ops-install"><img src="previews/ops-install.webp" width="360" alt="Install block"></a>

Package-manager tabs where the words two commands share glide into place and only the differences change.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/ops-install.json
```

[Live page](https://isleui.vercel.app/components/ops-install)

### Terminal run

<a href="https://isleui.vercel.app/components/tiny-cli"><img src="previews/tiny-cli.webp" width="360" alt="Terminal run"></a>

A command-line tool's deploy, shown finished and calm, that plays for real on Run again: the command types itself, steps tick with their timings lined up, progress bars creep by the eighth of a character and are replaced in place by their finished line, and it ends on a link you can open.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/tiny-cli.json
```

[Live page](https://isleui.vercel.app/components/tiny-cli)

## Marketing

### Polite announcement

<a href="https://isleui.vercel.app/components/edge-announce"><img src="previews/edge-announce.webp" width="360" alt="Polite announcement"></a>

An announcement bar that gives the time in your own time zone, counts down when it’s close and leaves by itself once the event is over.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/edge-announce.json
```

[Live page](https://isleui.vercel.app/components/edge-announce)

### Gathering header

<a href="https://isleui.vercel.app/components/edge-header"><img src="previews/edge-header.webp" width="360" alt="Gathering header"></a>

A site header that draws in from the edges into a floating glass island as you scroll, following your finger rather than snapping at a threshold.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/edge-header.json
```

[Live page](https://isleui.vercel.app/components/edge-header)

### Come and visit

<a href="https://isleui.vercel.app/components/part-contact"><img src="previews/part-contact.webp" width="360" alt="Come and visit"></a>

A contact section for a place people visit, with a calm drawn map of only the streets that matter and opening hours said in words, in the place’s own time: open until when, or when it opens next.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/part-contact.json
```

[Live page](https://isleui.vercel.app/components/part-contact)

### Yearly switch

<a href="https://isleui.vercel.app/components/pricing-yearly"><img src="previews/pricing-yearly.webp" width="360" alt="Yearly switch"></a>

Each plan shows its year as twelve soft payments; switch to yearly and they fuse into one, and the part you no longer pay breaks off, drops and opens into the money you keep.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/pricing-yearly.json
```

[Live page](https://isleui.vercel.app/components/pricing-yearly)

### Honest compare

<a href="https://isleui.vercel.app/components/proof-compare"><img src="previews/proof-compare.webp" width="360" alt="Honest compare"></a>

A comparison that's on your side: pick what matters and your rows rise to the top, a soft light settles on whichever choice fits best and one sentence says so, even when the answer is the other one.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/proof-compare.json
```

[Live page](https://isleui.vercel.app/components/proof-compare)

### Integrations, plainly

<a href="https://isleui.vercel.app/components/proof-integrations"><img src="previews/proof-integrations.webp" width="360" alt="Integrations, plainly"></a>

A calm integrations section: eight tools in an even grid, and for the one you pick, light running along a channel in each direction data actually moves, a closed lane where it doesn't, and what it can read and never gets.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/proof-integrations.json
```

[Live page](https://isleui.vercel.app/components/proof-integrations)

### Wall of notes

<a href="https://isleui.vercel.app/components/proof-notes"><img src="previews/proof-notes.webp" width="360" alt="Wall of notes"></a>

A wall of short customer notes on paper tinted by the kind of person who wrote them.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/proof-notes.json
```

[Live page](https://isleui.vercel.app/components/proof-notes)

### Proof FAQ

<a href="https://isleui.vercel.app/components/section-faq"><img src="previews/section-faq.webp" width="360" alt="Proof FAQ"></a>

An FAQ where answers show the real thing instead of a paragraph: flip a privacy switch and see what your partner sees, cancel and undo, watch where the money goes, download an actual export.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/section-faq.json
```

[Live page](https://isleui.vercel.app/components/section-faq)

### Choose your start

<a href="https://isleui.vercel.app/components/section-start"><img src="previews/section-start.webp" width="360" alt="Choose your start"></a>

A last call to action that lets you choose the day your free trial starts.

```bash
npx shadcn@latest add https://isleui.vercel.app/r/section-start.json
```

[Live page](https://isleui.vercel.app/components/section-start)

## License

The code in this repo is MIT licensed. See [LICENSE](LICENSE). The paid components aren't in this repo and have their own license: https://isleui.vercel.app/license.
