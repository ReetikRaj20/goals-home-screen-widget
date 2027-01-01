# My Goals

A simple Android Home screen widget for short, mid and long term goals. The days left count down by themselves. A Plan tab keeps your weekly plan at hand, and a journal page holds tables, files and monthly photos.

![Goals, history and private views](docs/overview.svg)

![The Plan tab and the journal page](docs/plan-and-journal.svg)

## How it works

![Add a goal, count down, done on time or overdue, then history](docs/how-it-works.svg)

## Install the widget

You need Android 12 or later and the newest [Claude app](https://claude.ai), on a plan that includes widgets. This is a widget for the Claude app, not an APK.

1. Download [`widget.js`](widget.js) and [`widget.json`](widget.json).
2. Attach both to a new Claude chat and send: *"Make this my Android Home screen widget, and keep the code as it is."*
3. Open the chat on your phone and tap **Add to home screen**.

## Use the widget

| To | Do this |
|---|---|
| Add a goal | Tap a placeholder, or **Add** and type `Career: New job` (the title is optional) |
| Complete a goal | Tap its circle |
| See completed goals | Tap the clock |
| Read your plan | Tap **Plan**, or the arrow beside the term until it says Plan |
| Turn the plan's pages | Tap the two arrow buttons |
| Hide everything | Tap the eye |
| Set end dates | Touch and hold the widget, then open its settings |

With no dates set, the terms run for 90, 180 and 365 days. Smaller sizes show fewer details.

## Write your plan

The plan comes with placeholders. Change `PLAN` at the top of `widget.js`, or ask Claude to do it in the same chat:

```js
{ name: "Monday", short: "Mon", days: [1], note: "3 tasks", rows: [
  ["Deep work", "90 min", "Your hardest task first"],   // name, value, text
  ["Exercise", "30 min"],                               // the text is optional
] },
```

- `days` are weekdays, from 0 for Sunday to 6 for Saturday. The plan opens on today's page, or on the next one.
- A page with no `days` suits notes, phases or rules.
- `GOALS` adds goals to start with, each with its own end date.
- Set `PLAN` to `null` to leave the tab out.

## The journal page

[`journal/index.html`](journal/index.html) is one file with no server and no account. Widgets can't take or keep photos, so pictures and attachments live here.

- **Goals:** a page for each goal with text, tables, pictures, short videos and files.
- **Monthly photos:** one or more a month by view, with optional weight and waist, and two photos side by side. Photos start blurred.

Open the file in a browser. To use it on a phone, fork this repository, turn on GitHub Pages, and open `/journal/` on your Pages address. You can also give the file to Claude and ask for a private artifact.

## Good to know

- Private mode and blurred photos have no PIN. Anyone who taps the button sees them.
- Goals you type stay in the Claude app. They can be lost if you sign out, switch devices or edit the widget.
- In a browser, the journal stays in that browser alone, and clearing its site data erases it. Keep your original photos.
- If your copy is public, don't write private plans into `widget.js`.

## Customize

Edit `TERMS`, `PLACEHOLDERS`, `GOALS`, `PLAN` and the colors in `K` in `widget.js`.
