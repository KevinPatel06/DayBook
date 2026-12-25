# DayBook

One personal iPhone app for everyday life. The home screen is a launcher: pick an app, or type into **Add anything** and let it sort what you wrote.

- **Plan**: routine, week, priorities and notes. Started as Life Centralized.
- **Money**: a monthly budget. Started as Finance Dashboard; its screens are unchanged.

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

Pushing to `main` builds an unsigned IPA on GitHub and publishes it as a release.

## How it fits together

| Folder | What's there |
|---|---|
| `src/app/index.tsx`, `src/home/` | Home: the app tiles, Add anything, and the rules that sort it |
| `src/app/planner/` and the sheets beside it | Plan |
| `src/app/money.tsx`, `src/budget/` | Money's screen, its database, and the bridge to its pages |
| `budget/` | The budget itself: `core/` and `shared/` run in the app; `src/` is its pages, built into one HTML file |

The budget's pages ask for data by channel name (`budget/core/apiMap.ts`). The app answers from its own SQLite database, which is how Home can show the gauge and save expenses without opening Money.

## Adding an app

1. Build its screens under `src/app/<name>/`.
2. Add an entry to `APPS` in `src/home/apps.tsx`: a name, where it opens, a small picture, and when it needs attention.

Home shows wide tiles for two apps and switches to a two-across grid from three.
