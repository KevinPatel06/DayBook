# DayBook

One personal iPhone app for everyday life. The home screen is a launcher: pick an app, or type into **Add anything** and let it sort what you wrote.

- **Plan**: routine, week, priorities and notes. Started as Life Centralized.
- **Money**: a monthly budget. Started as Finance Dashboard; its screens are unchanged.

It also has sixteen Home Screen and Lock Screen widgets, and reminders you set up in DayBook's settings: expenses daily or weekly, and plans by category, however many days ahead you like.

Everything stays on the phone. Each app backs up to a file from DayBook's settings, and backups from the two original apps restore here.

## Run it

```bash
npm ci
npm --prefix budget ci
npm run budget        # builds the budget screens into assets/budget (needed once, and after changing budget/src)
npx expo start
```

| Command | What it does |
|---|---|
| `npm run check` | Typecheck, lint and test the app |
| `npm run check:budget` | Typecheck and test the budget |
| `npm run budget` | Rebuild the budget screens |

Pushing to `main` builds an IPA on GitHub and publishes it as a release. Your sideloading app signs it when you install it.

## How it fits together

| Folder | What's there |
|---|---|
| `src/app/index.tsx`, `src/home/` | Home: the app tiles, Add anything, and the rules that sort it |
| `src/app/planner/` and the sheets beside it | Plan |
| `src/app/money.tsx`, `src/budget/` | Money's screen, its database, and the bridge to its pages |
| `src/widgets/` | The widgets: `data.ts`, `planner.ts` and `budget.ts` work out what they show, `sync.ts` hands it over, `collect.ts` takes in what was tapped |
| `src/notify/`, `src/budget/reminders.ts` | Sets the reminders |
| `src/services.ts` | Keeps reminders and widgets up to date after every change |
| `patches/` | Small fixes to two packages, applied on install (see below) |
| `budget/` | The budget itself: `core/` and `shared/` run in the app; `src/` is its pages, built into one HTML file |

The budget's pages ask for data by channel name (`budget/core/apiMap.ts`). The app answers from its own SQLite database, which is how Home can show the gauge and save expenses without opening Money.

## Adding an app

1. Build its screens under `src/app/<name>/`.
2. Add an entry to `APPS` in `src/home/apps.tsx`: a name, where it opens, its colors, a small picture, and what its tile says.

Home shows wide tiles for two apps and switches to a two-across grid from three.

## Widgets

iOS doesn't let a widget take typing, so **Add anything** opens DayBook with the keyboard up. The widget lists what you wrote and hasn't been saved yet, with a Save button, and offers the expenses you log most as one-tap buttons. Taps in a widget are kept there and go into DayBook the next time it opens.

| For | Widgets |
|---|---|
| Both | Add anything |
| Plan | Next up, Right now, Next 7 days, Month, Countdown, Priorities, Week goals, Goal, and a Plan button |
| Money | Left to spend, Envelopes, Bills and payday, Spending calendar, Savings, and a Money button |

Countdown, Goal, Envelopes and Savings can be set to one plan, goal, category or fund: hold down on the widget and tap Edit Widget (iOS 17 or later).

Each widget gets a list of what to show and when, up to two weeks ahead, so it changes by itself without waking DayBook. `sync.ts` remembers what each one was given (`shown.ts`) and only asks iOS to redraw one that would look different.

Widgets read what DayBook leaves for them in a shared "app group". Sideloading apps often rename that group; `patches/expo-widgets` finds the new name. If a signing app leaves the group out altogether, DayBook's settings say so under Widgets.

## Patches

- `expo-widgets`: finds the app group's real name after re-signing, and stops iOS asking for a new list the moment one runs out. Only DayBook can write one, so asking again and again would use battery for nothing.
- `react-native-webview`: starts loading a page before it's on screen, so Money is ready when you tap it.

After updating either package, check whether its patch still applies (`npm ci` says so) and is still needed.
