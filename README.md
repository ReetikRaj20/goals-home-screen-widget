# My Goals

A simple Android app for short, mid and long term goals, with a Home screen widget. The days left count down by themselves. A Plan tab keeps your weekly plan at hand, and a Journal tab holds notes, tables, files and monthly photos.

[![Download the Android app](docs/download.svg)](https://github.com/ReetikRaj20/goals-home-screen-widget/releases/latest/download/MyGoals.apk)

For Android 8 or later. Free, and it works offline.

![Goals, history and private views](docs/overview.svg)

## Install the app

You need Android 8 or later.

1. On your phone, download **[MyGoals.apk](https://github.com/ReetikRaj20/goals-home-screen-widget/releases/latest/download/MyGoals.apk)**.
2. Open it and allow the install. On a Samsung, turn off **Auto Blocker** for the install if it gets in the way.
3. In the app, open the settings at the top right and tap **Add the widget to the Home screen**.

## How it works

![Add a goal, count down, done on time or overdue, then history](docs/how-it-works.svg)

| To | Do this |
|---|---|
| Add a goal | Tap **+ Goal** |
| Complete a goal | Tap its circle, in the app or on the widget |
| Change a goal | Tap its text |
| See completed goals | Tap **History** |
| Hide everything | Tap the eye. Your fingerprint or phone PIN shows it again |
| Switch the widget's list | Tap its title: short, mid, long, plan |
| Set end dates, save or restore a backup | Open the settings |

- **Linked:** the app and its widget share the same goals, so a change in one shows in the other.
- **Private:** no account, no ads, no permissions. The app can't reach the internet.
- **Backup:** goals and photos are on your phone. Save a backup file now and then, and keep it private.

## Build it yourself

The source is in [`app`](app): plain Java and web pages, with no libraries. [`app/build.sh`](app/build.sh) builds the APK with the standard Android tools. Sign it with a key of your own.

## The Claude widget

If you use the [Claude app](https://claude.ai), the goals widget also works inside it, without the APK.

1. Download [`widget.js`](widget.js) and [`widget.json`](widget.json).
2. Attach both to a new Claude chat and send: *"Make this my Android Home screen widget, and keep the code as it is."*
3. Open the chat on your phone and tap **Add to home screen**.

It keeps its own goals, apart from the app's. For one list everywhere, and for your plan and journal, use the app and the widget that comes with it.
