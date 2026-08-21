# GEOI Training OS

A local-first training system for the Georgian Informatics Olympiad and competitive
programming generally: daily plans, a problem tracker with timers, contest mode, a
mistake book, weekly and monthly reports, a Word-capable notebook, and analytics that
refuse to claim more than the data supports.

Installable as a PWA on desktop, Android and iPhone. No account, no backend, no network
required after the first load.

---

## Quick start

```bash
npm install     # install dependencies
npm run dev     # dev server at http://localhost:5173
npm test        # run the test suite (184 tests)
npm run build   # typecheck + production build into dist/
npm run preview # serve the production build locally
```

`npm run build` runs `tsc -b` first, so a type error fails the build.

---

## Architecture

Logic lives outside React. Components read data and render it; they do not compute it.

```
src/
├── domain/          Types, constants and record factories. No I/O, no React.
│   ├── types.ts         Every persisted shape + the derived-stats shapes
│   ├── factories.ts     Constructors with an explicit default for every field
│   └── curriculum.ts    Seed topics and the Week 1 training plan
│
├── db/              Persistence. The only place Dexie is touched.
│   ├── db.ts            Schema + versioning; storage-failure handling
│   ├── repositories/    One module per aggregate (problems, topics, …)
│   ├── backup.ts        JSON export / validate / import (replace or merge)
│   └── seed.ts          Idempotent first-run seeding
│
├── analytics/       Pure functions over arrays of records.
│   ├── stats.ts         Aggregation: rates, topic usage, mistakes, day buckets
│   └── compare.ts       Period comparison + gated insight generation
│
├── reports/         Report construction and export.
│   ├── generate.ts      Build/refresh a report and its frozen stats snapshot
│   └── export/          html → neutral blocks → docx / markdown / text
│
├── lib/             Date, duration, timer arithmetic, search, downloads, ids
├── state/           Live-query hooks + settings and timer contexts
├── components/      UI primitives, layout shell, charts
└── features/        One folder per section of the app
```

### Why it is split this way

**The statistics engine is pure.** `computePeriodStats` takes arrays and returns a
snapshot. That is why the dashboard, the weekly report and the analytics page can never
disagree about "how many problems did I solve this week" — there is one implementation,
and it is unit-tested against fixtures rather than against a rendered screen.

**Repositories are the seam for future sync.** Nothing outside `src/db` imports Dexie.
Adding Supabase later means implementing the same small interface
(`all / get / put / update / remove`) against a remote, not rewriting features. The
merge-by-`updatedAt` conflict rule that backup import already uses is the same rule a
sync layer would need, which is why it lives in `backup.ts` rather than in a screen.

**Focused time has exactly one definition.** Every timer — problem, contest, plain study
— writes a `StudySession` row on stop. Aggregations read only those rows, never a
problem's `timeSpentSeconds`, so the same minute can never be counted twice.

**Timers are wall-clock derived, never counters.** A timer stores `lastStartedAt` and
`accumulatedSeconds`; elapsed time is recomputed on every render. A backgrounded tab,
a locked phone or a closed laptop all resume correctly, and a refresh loses nothing.
Timers left running for more than six hours are capped on next load and the user is
told, rather than silently recording a 14-hour "study session".

**Export parses once.** Editor HTML is converted to a small neutral block model, and the
DOCX, Markdown and plain-text writers all consume that. The `.docx` output is a real
OOXML package built with the `docx` library — the tests unzip it and assert on the XML,
so a renamed-HTML fake would fail.

### Data-integrity decisions worth knowing

- **Rates are `number | null`, never `0`.** "No data" and "zero percent" are different
  claims, and conflating them is how dashboards start lying.
- **Insights are gated.** A comparative claim needs ≥ 8 problems in *both* periods and
  an effect of ≥ 8 percentage points. A topic is not called strong or weak below 4
  recorded problems. An empty insight list is the correct output for a quiet week.
- **Topic status is never inferred.** Spending time on a topic does not promote it to
  "Comfortable" — you set that yourself, and the evidence is shown next to your claim.
- **Reports freeze their numbers.** A report stores the stats as computed when written,
  so reopening last month shows what you reported, not what it looks like after you edit
  old records. "Refresh stats" recomputes on demand and never touches your prose.
- **Unique-index writes are transactional.** Creating a daily plan or a report does its
  check-and-insert inside one Dexie transaction, so a double-tapped button or two open
  tabs cannot produce a `ConstraintError`.

### Schema versioning

`db.ts` declares the IndexedDB schema with a Dexie version number. Future releases add
tables or indexes by declaring a higher `.version(n).stores({...})` with an `.upgrade()`
block; existing rows are migrated rather than dropped. Separately, `settingsRepo.get()`
merges the stored row over current defaults, so a field added in a later release is
never `undefined` for someone upgrading from an older build. JSON backups carry their
own `version` and are accepted from newer app versions with a warning rather than a
rejection.

---

## Testing

```bash
npm test              # single run
npm run test:watch    # watch mode
```

184 tests, covering the parts where a silent error would corrupt months of records:

| Area | What is tested |
|---|---|
| `lib/date` | ISO week numbers across year boundaries, leap years, round-trips for every day of a year |
| `lib/time` | Duration formatting and parsing (`90`, `1h30`, `1:30`) |
| `lib/timer` | Elapsed across pause/resume, reload, backwards clock, runaway capping |
| `lib/search` | AND matching, field weighting, ranking |
| `analytics/stats` | Result breakdown, independent-solve %, study-time and mistake aggregation, topic stats, day buckets, weekly and monthly period scoping |
| `analytics/compare` | That claims are *withheld* below the sample and effect thresholds |
| `reports/generate` | Section sets, prefilled statistics, refresh preserving prose |
| `reports/export` | HTML parsing, Markdown output, and real DOCX packages (tests unzip the archive and assert on `word/document.xml`) |
| `db/backup` | Round-trip, validation of hostile input, replace vs merge, conflict resolution |
| `db/seed` | Week 1 installs 7 days and a contest, nothing pre-completed, never overwrites |
| `db/concurrency` | Racing creates on unique indexes |
| `state/TimerProvider` | That a running timer's on-screen readout actually advances |

---

## Deploying to Netlify

`netlify.toml` is committed and needs no changes.

**Option A — connect the Git repository (recommended)**

1. Push this project to GitHub/GitLab.
2. In Netlify: **Add new site → Import an existing project**, pick the repo.
3. Netlify reads `netlify.toml`, so the build command (`npm run build`), publish
   directory (`dist`) and Node version (22) are already correct. Click **Deploy**.
4. Every push to the default branch redeploys.

**Option B — Netlify CLI**

```bash
npm install -g netlify-cli
netlify login
npm run build
netlify deploy --prod --dir=dist
```

**Option C — drag and drop**

Run `npm run build` and drag the `dist` folder onto <https://app.netlify.com/drop>.

### What the config does

- **SPA routing.** A catch-all redirect serves `index.html` with status 200, so
  `/reports/weekly/2026-W34` works on a hard refresh and as a shared link. A
  `public/_redirects` file duplicates this as a fallback.
- **Cache headers.** Fingerprinted files under `/assets/*` are immutable for a year;
  `index.html`, `sw.js` and `manifest.webmanifest` are `must-revalidate`, so a new
  deploy is picked up instead of being served stale.
- **HTTPS.** Netlify provisions it automatically — required for service workers and
  therefore for installability.

---

## Installing the PWA

The app must be served over HTTPS, which your Netlify URL is.

### Android (Chrome, Edge, Samsung Internet)

1. Open your Netlify URL.
2. Either tap **Install** on the banner the app shows, or open the browser menu (⋮) and
   choose **Install app** / **Add to Home screen**.
3. Confirm. It appears in the app drawer and opens full-screen with no browser chrome.

### iPhone and iPad (Safari — required)

iOS only allows installation from Safari; Chrome on iOS cannot do it.

1. Open your Netlify URL **in Safari**.
2. Tap the **Share** button (the square with the arrow).
3. Scroll and tap **Add to Home Screen**.
4. Name it and tap **Add**.

The icon appears on your home screen and opens full-screen. iOS gives each installed PWA
its own storage; see the warning below.

### Desktop (Chrome, Edge, Brave)

Click the install icon in the address bar, or use the browser menu → **Install GEOI
Training OS**.

### Updates

A new deploy is downloaded in the background. You are shown a banner reading *"A new
version is ready"* with a **Reload** button — the app never reloads itself, so an update
cannot interrupt you mid-report. Your data is untouched by updating.

---

## Where your data lives, and how backups work

### Where

Everything is stored in **IndexedDB in the browser on the device you used**, under the
database name `geoi-training-os`, scoped to the site's origin. Nothing is uploaded
anywhere. There is no account and no server — which also means nobody can recover your
data for you.

Settings → Storage shows the exact origin, how much space is used, and whether the
browser has granted eviction protection.

### What this means in practice

- Data does **not** sync between your laptop and your phone. Each device has its own
  database. Moving data between them is an export on one and an import on the other.
- Clearing browsing data / site data for the site **deletes everything**.
- Private/incognito windows get a temporary database that is discarded on close.
- On iOS, uninstalling the home-screen app can discard its storage.
- Browsers may evict storage under pressure. Settings → **Ask for persistent storage**
  requests exemption; most browsers grant it once the app is installed.

### Backups

Settings → **Export all data (JSON)** writes a single file
(`geoi-training-backup-YYYY-MM-DD-HH-MM-SS.json`) containing every record: problems,
topics, daily plans, sessions, timers, contests, upsolve items, mistakes, reports,
documents, folders and settings. Keep it somewhere off the device — cloud drive, email
to yourself, USB stick.

**Import a backup** offers two modes:

- **Replace** — deletes everything on this device and installs the file. A true restore.
  Requires typing `REPLACE` to confirm.
- **Merge** — keeps both sides and resolves per-record conflicts by keeping whichever
  copy was edited most recently. This is how to combine work done on two devices.

The importer validates the file before touching anything, refuses records without ids,
and accepts backups written by a *newer* version of the app with a warning rather than
failing outright.

The app tracks when you last exported and warns on the Settings page once you pass the
reminder threshold (14 days by default; set it to 0 to turn it off).

### Everything is also exportable individually

- Weekly and monthly reports → **Word (.docx)**, Markdown, plain text
- Notebook documents → **Word (.docx)**, Markdown, plain text

These are real `.docx` packages: headings, bold/italic/underline, bullet and numbered
lists, checklists, code blocks, block quotes, links, horizontal rules and tables all
survive into Word, Google Docs and LibreOffice.

---

## Offline behaviour

The service worker precaches the app shell and all assets, so after the first visit the
app opens with no connection. All data is local, so every feature — planning, logging
problems, running timers, contest mode, writing reports, exporting Word documents —
works entirely offline. Nothing in the app requires the network.

---

## Sections

| Section | What it is for |
|---|---|
| **Dashboard** | What to do today, this week's real numbers, and the backlog that is easy to forget |
| **Daily** | Plan, tasks, targets, end-of-day reflection, planned vs actual, calendar history |
| **Problems** | Every attempt with result, time, attempts, WA/TLE counts, lesson, revision flag; filters on all of it |
| **Topics** | Your curriculum with a status you set, shown next to the evidence |
| **Contest** | Distraction-free timed mode, review afterwards, upsolve queue |
| **Mistake Book** | Categorised mistakes with cause, correction and prevention; recurrence detected automatically |
| **Weekly / Monthly Reports** | Auto-filled statistics plus the writing prompts, exportable to Word |
| **Notebook** | Rich-text documents with folders, autosave, word count and Word export |
| **Analytics** | Period comparisons and observations, withheld when the data is too thin |
| **Settings** | Targets, theme, backups, storage, and the danger zone |

Global search (⌘K / Ctrl-K, or `/`) covers problems, topics, mistakes, documents,
reports and daily plans.

---

## Future directions the structure already allows

Deliberately not built, but not blocked either:

- **Cloud sync / Supabase** — implement the repository interface against a remote; the
  `updatedAt` conflict rule already exists in `backup.ts`.
- **Cross-device sync** — same seam; records already carry `createdAt`/`updatedAt`.
- **Coach/mentor view** — reports are already structured documents with stats snapshots.
- **AI-assisted analysis** — `analytics/` returns typed snapshots that are a natural
  input, and the insight-gating thresholds are already defined in one place.
