# My Goals

A simple Android app for short, mid and long term goals, with a Home screen widget. Every goal has its own deadline, its own slider and its own time left, such as "1 yr 2 mon 10 days", and counts down by itself. A Plan tab keeps your weekly plan at hand, and a Journal tab holds notes, tables, files and monthly photos.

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
| Add a goal | Tap **+ Goal** and pick its end date |
| Measure a goal | Give it steps, or a number such as 2 books |
| Tick a step, or add one | Tap its box or **+**, in the app or on the widget. The arrow undoes it |
| Complete a goal | Tap its circle, in the app or on the widget |
| Change a goal | Tap its text |
| See completed goals | Tap **History** |
| Hide everything | Tap the eye. Your fingerprint or phone PIN shows it again |
| Switch the widget's list | Tap its title: short, mid, long, plan |
| Set the usual end date of a term, save or restore a backup | Open the settings |

- **Progress:** the knob is today and the filled part is what you have done. If the fill trails the knob, the goal says **Behind**.
- **Weekly review:** once a week the app goes through your open goals one by one: keep, move the date, done or drop. Your answers go into the journal.
- **Reminders:** if you turn them on, you get one notification when 7 days are left, one on the last day, and one for the weekly review. Pick the day and time in the settings. The slider also turns amber in the last 7 days and red when a goal is overdue.
- **Fits:** the app and the widget follow the text size that you set on your phone.
- **Linked:** the app and its widget share the same goals, so a change in one shows in the other.
- **Private:** no account and no ads, and the app can't reach the internet. It asks only to send notifications, and only if you turn reminders on.
- **Backup:** goals and photos are on your phone. Save a backup file now and then, and keep it private.

## Build it yourself

The source is in [`app`](app): plain Java and web pages, with no libraries. [`app/build.sh`](app/build.sh) builds the APK with the standard Android tools. Sign it with a key of your own.

## The Claude widget

If you use the [Claude app](https://claude.ai), the goals widget also works inside it, without the APK.

1. Download [`widget.js`](widget.js) and [`widget.json`](widget.json).
2. Attach both to a new Claude chat and send: *"Make this my Android Home screen widget, and keep the code as it is."*
3. Open the chat on your phone and tap **Add to home screen**.

It keeps its own goals, apart from the app's. For one list everywhere, and for your plan and journal, use the app and the widget that comes with it.

## License

[MIT](LICENSE). You are free to use, change and share it.
