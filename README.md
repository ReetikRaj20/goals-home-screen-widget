# My Goals

A simple Android Home screen widget for short, mid and long term goals. The days left count down by themselves.

![Goals, history and private views](docs/overview.svg)

## How it works

![Add a goal, count down, done on time or overdue, then history](docs/how-it-works.svg)

## Install

You need Android 12 or later and the newest [Claude app](https://claude.ai), on a plan that includes widgets. This is a widget for the Claude app, not an APK.

1. Download [`widget.js`](widget.js) and [`widget.json`](widget.json).
2. Attach both to a new Claude chat and send: *"Make this my Android Home screen widget, and keep the code as it is."*
3. Open the chat on your phone and tap **Add to home screen**.

## Use

| To | Do this |
|---|---|
| Add a goal | Tap a placeholder, or **Add** and type `Career: New job` (the title is optional) |
| Complete a goal | Tap its circle |
| See completed goals | Tap the clock |
| Hide everything | Tap the eye |
| Set end dates | Touch and hold the widget, then open its settings |

With no dates set, the terms run for 90, 180 and 365 days. Smaller sizes show fewer details.

## Good to know

- Private mode has no PIN. Anyone who taps the eye again sees the goals.
- Goals stay in the Claude app, not in this repository. They can be lost if you sign out, switch devices or edit the widget.

## Customize

Edit `TERMS`, `PLACEHOLDERS` and the colors in `K` at the top of `widget.js`.
