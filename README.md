# Tracker (RememberForever)

Habit tracking for [Obsidian](https://obsidian.md): a click-to-mark grid in the sidebar, a shared-axis log table for any note, calendar heatmaps, bar charts and streak stats. Your data stays in plain Markdown frontmatter.

![Every habit against one shared day axis, with weekend shading and welded runs](docs/habit-table.png)

## Why

Most habit trackers give each habit its own strip, so logging three days across four habits means four separate hunts for the right column. This one puts every habit on **one shared day axis**: the columns line up, today is always the rightmost cell, and a week of catching up is a handful of clicks in one place.

Nothing is stored in a database. A habit is a Markdown note, and a completed day is a date in its frontmatter, so your history survives the plugin.

## Features

- **Log table** — every habit as a row against one scrollable day axis, anchored on today. Weekends are shaded, consecutive completions weld into a single bar, and each row keeps its name pinned while the dates scroll.
- **Sidebar panel** — the same table in a narrow panel, or a per-habit heatmap with weeks as columns that re-flows as you resize. Streak badge and goal progress ride along with the name.
- **Stats modal** — 3-month calendar, 6-month bar chart, current streak, longest streak and best month.
- **`habits` code block** — embed the table, a heatmap, calendars, a bar chart or streak cards in any note. Cells stay clickable and every open block stays in sync with the sidebar.
- **Dashboard generator** — one note covering every habit, table first.
- **New habit button** — writes the note, picks an unused colour, opens it for renaming.

### Sidebar

![The sidebar's Row layout: pinned names, shared axis, stats button on the right](docs/sidebar.png)

Open it from the ribbon icon or **Command Palette → Tracker (RememberForever): Open habit sidebar**.

Click any cell to toggle that day. Click a habit name to open its note, or mod-click for a new tab. The chart icon at the end of each row opens the stats modal. The **Heatmap / Row** switch changes layout and the cog opens settings.

The panel is narrow on purpose, so the name column is capped against the panel width: dragging it narrower shrinks the habit name rather than squeezing out the day cells, and below roughly 220px the streak and goal step aside to keep the name readable.

## Data model

Each habit is one Markdown file in a habits folder (default `Habits/`, subfolders included). Completed dates live in frontmatter:

```yaml
---
color: "#39d353"   # any CSS colour, used by the grid and the bar chart
maxGap: 0          # days of grace before a streak breaks; 0 = every day counts
goal: 3            # how many times per goalPeriod
goalPeriod: week   # day | week | month
entries:
  - 2026-07-01
  - 2026-07-03
  - 2026-07-04
---
```

Only `entries` is required. The habit name comes from `title` if set, otherwise the filename, so renaming the note renames the habit. A goal of one per day shows nothing, since `1/1 today` is noise.

Compatible with existing `habit-tracker-21` files. No migration needed.

## Installation

### Manual

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest).
2. Copy them into `<vault>/.obsidian/plugins/tracker-remember-forever/`.
3. Enable the plugin in **Settings → Community plugins**.

### Via BRAT

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. Add this repository URL in BRAT settings.
3. Enable the plugin.

## The `habits` code block

````markdown
```habits
habits: [exercise, read]   # filenames without .md; omit for all habits
view: table                # table | heatmap | calendar | bar | streak
months: 6
stats: true                # heatmap only: stat cards under each grid
```
````

Every field is optional.

| view | what it draws |
|---|---|
| `table` | every habit as a row on one shared, scrollable day axis, anchored on today |
| `heatmap` | a week-column grid per habit at full note width, with month labels |
| `calendar` | one month grid per habit, per month in `months` |
| `bar` | monthly completion counts, all selected habits on one axis |
| `streak` | compact cards: current streak, longest streak, best month |

Cells are clickable in `table`, `heatmap` and `calendar`. Week start comes from settings, so changing it updates blocks already on screen.

In a note the heatmap stretches its columns to share the available width, so `months: 12` fits any pane and follows a resize. For `bar`, `months` is a ceiling: it starts at the first month with data rather than padding the axis with empty columns.

## Settings

Reachable from the cog in the sidebar.

- **General** — habits folders (several, one per line), week start day, and the dashboard note generator.
- **Habit labels** — show streaks, show goals. Both apply to the sidebar and to table blocks.
- **Habit order** — move buttons; the order applies everywhere. Unplaced habits sort alphabetically at the end, so a new habit lands at the bottom. Renaming keeps its position.

### Dashboard note

**Settings → Create dashboard note** writes three sections: the log table, a 12-month heatmap with each habit's stat cards under its own grid, then monthly volume across all habits. It names no habits, so the note stays correct as you add and remove them.

It never overwrites. If `Habits Dashboard.md` exists it takes the next free name, matched case-insensitively so a `Habits dashboard` on macOS is not clobbered.

## Development

```bash
npm install
npm run dev     # watch mode
npm run build   # production build
npm test        # 54 unit tests
```

Requires Node.js 18+. The build uses [esbuild](https://esbuild.github.io/) and bundles one runtime dependency, [preact](https://preactjs.com/) via `preact/compat`, aliased in `esbuild.config.mjs` and `tsconfig.json` so the source imports from `react`. Obsidian and CodeMirror packages are externalized, and code block YAML is parsed with Obsidian's own `parseYaml`. Charts are CSS rather than a charting library, so `main.js` is around 44KB.

Tests cover the date and streak maths in `src/computations.ts`. Components are verified by hand in Obsidian, since Jest runs in a `node` environment and does not collect `.tsx`.

## License

[MIT](LICENSE).

This plugin shares no code with `habit-tracker-21`, which is GPL-3.0. It reads the same frontmatter, and that is the whole of the relationship.
