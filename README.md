# My Goals

An Android app and Home screen widget for your short, mid and long term goals. It counts down to each deadline by itself, shows whether you are ahead or behind, and asks you once a week what still matters. A separate body journal shows how your body changes, month by month.

[![Download the Android app](docs/download.svg)](https://github.com/ReetikRaj20/goals-home-screen-widget/releases/latest/download/MyGoals.apk)

For Android 8 or later. Free, no account, and it works offline.

![Goals, history and private views](docs/overview.svg)

## Examples

| Your goal | Set it up as | What you then see |
|---|---|---|
| Update my CV | An end date | "1 mon 12 days left", counting down |
| Read 12 books | **A number**: out of 12 books | "3 of 12 books". Tap **+** after each book |
| Run a half marathon | **Steps**: Buy shoes, Run 5 km, Run 10 km, Race day | The next step. Tick it and the one after shows |

## Ahead or behind?

On a goal with steps or a number, the knob is today and the filled part is what you have done.

![How to read a goal: ahead, behind, the last 7 days and overdue](docs/progress.svg)

You can tick a step or tap **+** on the widget too, without opening the app. Tapped by mistake? The arrow beside it undoes it.

## The weekly review

Once a week the app goes through your open goals, and you decide on each: keep it, move the date, done, or drop it.

![Decide on each goal, say why, and look back later](docs/review.svg)

## Reminders

They are off until you turn them on. You pick the time, and the day of the review, in the settings.

| When | The notification |
|---|---|
| 7 days before a deadline | **7 days left**: Read 12 books (9 of 12 books) |
| On the last day | **Last day**: Update my CV |
| On your review day | **Weekly review**: Two minutes to keep, move or drop your goals |

While your goals are hidden, a reminder does not name the goal.

## Body journal

The **Body** tab is a journal of your body over time, not of your goals. Once a month you add a photo, with your weight and waist if you like, and later you put two months side by side.

![Compare two months, add a photo, and keep notes](docs/body.svg)

*These are dummy pictures.* Your own photos open blurred until you tap **Show photos**, and the app removes the location from them before it saves them. **Notes** holds pages of text, tables and files, for training, sleep or how you feel.

## Plan

The **Plan** tab opens on the page that fits today. A page can belong to days of the week, to months of the year, or to both.

![A gym day, a study day and a page for January](docs/plan.svg)

| The page is for | Good for |
|---|---|
| Mondays | A gym or study day |
| January | The focus of a month |
| Mondays, November to February | A winter routine that replaces the usual Monday |

## Install

1. On your phone, download **[MyGoals.apk](https://github.com/ReetikRaj20/goals-home-screen-widget/releases/latest/download/MyGoals.apk)**.
2. Open it and allow the install. On a Samsung, turn off **Auto Blocker** for the install if it gets in the way.
3. In the app, open the settings at the top right and tap **Add the widget to the Home screen**.

To update, install the new version over the old one. Your goals stay.

## How to

![Add a goal, count down, done on time or overdue, then history](docs/how-it-works.svg)

| To | Do this |
|---|---|
| Add a goal | Tap **+ Goal** and pick its end date |
| Change a goal, or give it steps | Tap its text |
| Complete a goal | Tap its circle, in the app or on the widget |
| See what you finished, on time or late | Tap **History** |
| Hide everything before you hand over your phone | Tap the eye. Your fingerprint or phone PIN shows it again |
| Switch the widget's list | Tap its title, or a tab on the large widget |
| Read your past reviews | Tap **History**, then **Your weekly reviews** |
| Start a review now | Open the settings and tap **Start a weekly review** |
| Save or restore a backup | Open the settings |

## Your data

- **Private:** no account, no ads, and the app can't reach the internet. The only permission it asks you for is to send notifications.
- **On your phone:** the app keeps your goals and photos there and sends them nowhere. If Android's own backup is on, your Google account may hold a copy of the app's data.
- **Backup:** don't rely on that copy. Save a backup file now and then, and keep it private.

## Build it yourself

The source is in [`app`](app): plain Java and web pages, with no libraries. [`app/build.sh`](app/build.sh) builds the APK with the standard Android tools. Sign it with a key of your own.

## The Claude widget

An earlier, simpler version of the widget runs inside the [Claude app](https://claude.ai), without the APK. It has no steps, reminders or weekly review, and it keeps its own goals.

1. Download [`widget.js`](widget.js) and [`widget.json`](widget.json).
2. Attach both to a new Claude chat and send: *"Make this my Android Home screen widget, and keep the code as it is."*
3. Open the chat on your phone and tap **Add to home screen**.

## License

[MIT](LICENSE). You are free to use, change and share it.
