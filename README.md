<h1 align="center">Waypoint</h1>

<p align="center">
  Daily habits and learning roadmaps in one place.<br>
  Plain HTML, CSS and JavaScript. No build step, no server, no account. Your data stays in your browser.
</p>

> **Waypoint is a working name.** To rename it, change the text in `index.html` (title, header), `js/shell.js` (tab titles) and this file.

---

## Two apps, one look

| Tab | What it is |
|---|---|
| **Habits** | The Habit Tracker, unchanged: cards with priorities (Main / High / Med / Low), streaks, points and levels, four chart types, heatmap, movable panels. |
| **Roadmaps** | Plan what you're learning as a graph of topics, each with a checklist (**Check**) and daily habits (**Pulse**). Based on [roadmap_web](https://github.com/sloptember/roadmap_web). |

Roadmaps now looks like the Habit Tracker: black background, white text, **one accent colour with shades**. The accent is shared: **pick a colour in Habits and Roadmaps (and the header) change with it.** Progress states are shades of that colour instead of red / amber / green.

Each roadmap can also have **its own colour** (pick it when creating or editing a roadmap). Its card and every screen inside it use that colour, with the same shading as the accent. The first swatch is the site colour.

## What's new in Roadmaps

- **Images.** Add an image **link** to a roadmap, a node or a task. Roadmaps get a cover image on their card, nodes get a thumbnail on the graph and a banner on their page, tasks get a thumbnail and a full image when opened. The edit dialogs show a live preview. Only `http://` and `https://` links are accepted, and a dead link just hides the image.
- **Labels.** Tag a roadmap, node or task: type a label and press **Enter** (or comma). Labels are tinted with shades of the accent colour, and the same label always gets the same shade. Click a label to **filter**: on the home page to find roadmaps, on a node page to filter its checklist. The home search also matches labels.
- **Descriptions** were already there for all three (Markdown); they sit alongside the new fields.
- Files exported from Roadmaps include the images and labels. Files without them still import, and files from the desktop Roadmaps app still work.
- The light theme is gone, to keep a single look.

## Where is my data?

In your browser's local storage, with each app in its own namespace (`shared/store.js`):

| Key | What |
|---|---|
| `waypoint/habits/...` | Habits' data |
| `waypoint/roadmaps/...` | Roadmaps' data |
| `waypoint/site/...` | settings every app shares: the accent colour and the sound switch |

Apps never call `localStorage` directly. Each opens its own namespace with `Store.app('name')`; reading another app's data takes an explicit, read-only `Store.peek('name')` (nothing uses it today). On GitHub Pages every site of the same owner shares one storage origin, so the prefix also keeps Waypoint apart from the stand-alone [roadmap_web](https://github.com/sloptember/roadmap_web). The first visit copies data from the old keys (`habit-tracker-v1`, `roadmaps-web/v1`) and leaves those keys as they are.

Nothing is uploaded anywhere. That also means:

- Another browser, device or private window starts empty.
- Clearing site data deletes it. **Back up from each tab now and then**: *Export backup* in Habits, *Backup* in Roadmaps. Importing the file restores it.

## Run it locally

Any static server works:

```bash
npm start            # http://localhost:8080  (tiny built-in server, nothing to install for this part)
# or
python -m http.server 8000
```

Opening `index.html` straight from disk won't work in every browser, because the two sections load in frames.

## Deploy to GitHub Pages

This repo has a workflow (`.github/workflows/pages.yml`) that runs the tests and publishes the site.

1. **Settings → Pages → Build and deployment → Source: GitHub Actions** (one time).
2. Push to `main`. After a minute the site is at `https://<owner>.github.io/<repo>/`.

On GitHub's free plan, Pages only works for **public** repositories.

## How it's put together

```
index.html, css/shell.css, js/shell.js   the header and the two tabs (each section runs in its own frame)
shared/store.js                          per-app storage namespaces, shared site settings, one-time move from the old keys
shared/accent.js                         the site accent (and per-roadmap colours) as --acc/--mn/--hi/--md/--lo
shared/sound.js                          chimes for apps other than Habits; the on/off switch is a site setting
habits/                                  the desktop Habit Tracker renderer, as is
  js/web-api.js                          browser stand-in for the desktop bridge (its namespace, shared settings, backups)
  web.css                                drops the desktop drag strip
roadmaps/                                roadmap_web, restyled and extended
  css/habit-theme.css                    the Habit Tracker look + styles for images and labels
  js/core.js                             data, scoring, layout, import/export (images and labels live here)
  js/app.js                              screens and dialogs
tests/                                   habits.test.js (the original 230 tests), store.test.js, roadmaps.test.js, sound.test.js
```

Why frames? Both apps are written as plain scripts that share one global scope (`state`, `render`, `$`…), and both have generic CSS. Running each in its own frame keeps them from clobbering each other, and lets the Habit Tracker code stay exactly as it is on the desktop.

## Tests

```bash
npm install
npm test
```

## Credits

Habit Tracker © Qasim Tariq. Roadmaps web © Abdul Rauf. Both MIT licensed, see `LICENSE`.
