// Date/stats utilities. Obsidian's `moment` is the only API touched here, and
// only to read the locale.
import { moment } from 'obsidian';

/**
 * Obsidian keeps moment's locale on its display language, so month names follow
 * the app rather than the OS. 'default' would give a French Obsidian on an
 * English Mac English month names, and vice versa.
 */
export const uiLocale = (): string => moment.locale();

export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr: string, n: number): string {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return formatDate(d);
}

export function daysBetween(a: string, b: string): number {
  const msPerDay = 86400000;
  return Math.round(Math.abs(parseDate(a).getTime() - parseDate(b).getTime()) / msPerDay);
}

/**
 * Round-trips through Date rather than only checking for NaN: new Date(2026, 12, 40)
 * silently rolls over to 2027-02-09 instead of failing, so a typo like '2026-13-40'
 * would otherwise pass and then sort and plot as two different days.
 */
function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && formatDate(parseDate(s)) === s;
}

/**
 * Coerce whatever the YAML parser handed us into 'YYYY-MM-DD', or null.
 * Frontmatter dates arrive as strings, Date objects, or unpadded ('2026-8-5'),
 * depending on who wrote the file. Never widen this to guessing formats.
 */
export function normalizeDate(value: unknown): string | null {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : formatDate(value);
  }
  if (typeof value !== 'string') return null;
  const m = value.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const s = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return isValidDate(s) ? s : null;
}

/**
 * The one place HabitData.entries gets its shape: valid 'YYYY-MM-DD', deduped,
 * sorted ascending. Everything downstream relies on that and re-checks none of
 * it, so duplicate frontmatter dates have to be collapsed here.
 */
export function normalizeEntries(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const dates = raw
    .map(normalizeDate)
    .filter((d): d is string => d !== null);
  return [...new Set(dates)].sort();
}

/**
 * Clean a user-entered folder list. Stray slashes and whitespace go, so 'Habits/'
 * and '/Habits' both match 'Habits'. Blank lines are dropped, duplicates too.
 * An empty result would silently match nothing, so it falls back to 'Habits'.
 */
export function normalizeFolders(paths: unknown): string[] {
  const list = Array.isArray(paths) ? paths : [paths];
  const cleaned = list
    .filter((p): p is string => typeof p === 'string')
    .map(p => p.trim().replace(/^\/+|\/+$/g, ''))
    .filter(p => p !== '');
  const unique = [...new Set(cleaned)];
  return unique.length > 0 ? unique : ['Habits'];
}

/** 0 = leftmost column of the week, given where the week starts. */
export function weekdayIndex(dateStr: string, startWeekOn: 'Mon' | 'Sun'): number {
  const dow = parseDate(dateStr).getDay(); // 0=Sun
  return startWeekOn === 'Mon' ? (dow === 0 ? 6 : dow - 1) : dow;
}

/**
 * How many days a week-column heatmap should cover to fill `width` exactly,
 * ending on today's week. A heatmap is always 7 rows tall, so spare width is
 * spent on more history rather than left blank.
 */
export function daysThatFill(
  width: number,
  today: string,
  startWeekOn: 'Mon' | 'Sun',
  cell: number,
  gap: number,
): number {
  const columns = Math.max(1, Math.floor((width + gap) / (cell + gap)));
  const trailing = 6 - weekdayIndex(today, startWeekOn); // days after today in its week
  return Math.max(7, columns * 7 - trailing);
}

/**
 * Day list for a grid ending today. `padToWeeks` extends it backwards to a whole
 * number of weeks so heatmap rows line up with weekdays; the extra leading days
 * fall outside the window and render blank.
 */
export function buildDays(
  today: string,
  daysToShow: number,
  padToWeeks: boolean,
  startWeekOn: 'Mon' | 'Sun',
): string[] {
  const first = addDays(today, -(daysToShow - 1));
  if (!padToWeeks) {
    return Array.from({ length: daysToShow }, (_, i) => addDays(first, i));
  }
  const gridStart = addDays(first, -weekdayIndex(first, startWeekOn));
  const gridEnd = addDays(today, 6 - weekdayIndex(today, startWeekOn));
  const total = daysBetween(gridStart, gridEnd) + 1;
  return Array.from({ length: total }, (_, i) => addDays(gridStart, i));
}

/**
 * Longest chain of entries where each consecutive gap is <= maxGap + 1 days.
 *
 * Every function below takes `entries` as HabitData.entries already is: valid
 * 'YYYY-MM-DD', deduped and sorted ascending, which parseHabitData guarantees.
 * They do not re-check it — one boundary owns the invariant.
 */
export function longestStreak(entries: string[], maxGap: number): number {
  if (entries.length === 0) return 0;

  let longest = 1;
  let current = 1;
  for (let i = 1; i < entries.length; i++) {
    if (daysBetween(entries[i - 1], entries[i]) <= maxGap + 1) {
      current++;
      longest = Math.max(longest, current);
    } else {
      current = 1;
    }
  }
  return longest;
}

/**
 * Number of consecutive entries in the streak ending at (or before) today.
 * Gap between any two consecutive entries must be <= maxGap + 1 days.
 */
export function calculateStreak(entries: string[], today: string, maxGap: number): number {
  if (entries.length === 0) return 0;

  // Most recent entry must be within grace window of today
  if (daysBetween(entries[entries.length - 1], today) > maxGap + 1) return 0;

  let streak = 1;
  for (let i = entries.length - 1; i > 0; i--) {
    const gap = daysBetween(entries[i - 1], entries[i]);
    if (gap > maxGap + 1) break;
    streak++;
  }
  return streak;
}

/**
 * Dates that fall between consecutive entries within the maxGap window.
 * These are rendered at reduced opacity (grace period visualization).
 */
export function getGraceDates(entries: string[], maxGap: number): Set<string> {
  const grace = new Set<string>();
  if (maxGap === 0) return grace;

  for (let i = 0; i < entries.length - 1; i++) {
    const gap = daysBetween(entries[i], entries[i + 1]);
    if (gap > 1 && gap <= maxGap + 1) {
      for (let d = 1; d < gap; d++) {
        grace.add(addDays(entries[i], d));
      }
    }
  }
  return grace;
}

/**
 * How many times the habit was completed in the current period vs the goal target.
 */
export function calculateGoalProgress(
  entries: string[],
  goal: number,
  goalPeriod: 'day' | 'week' | 'month',
  today: string,
  startWeekOn: 'Mon' | 'Sun',
): { completed: number; target: number } {
  if (goalPeriod === 'day') {
    return { completed: entries.filter(e => e === today).length, target: goal };
  }

  if (goalPeriod === 'month') {
    const prefix = today.slice(0, 7); // 'YYYY-MM'
    return { completed: entries.filter(e => e.startsWith(prefix)).length, target: goal };
  }

  // week
  const todayDate = parseDate(today);
  const dow = todayDate.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const offsetToMonday = startWeekOn === 'Mon' ? (dow === 0 ? -6 : 1 - dow) : -dow;
  const weekStart = formatDate(new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + offsetToMonday));
  const weekEnd = addDays(weekStart, 6);
  const completed = entries.filter(e => e >= weekStart && e <= weekEnd).length;
  return { completed, target: goal };
}

/**
 * The calendar month with the most entries, and a label for it. Ties go to the
 * earliest month, so the figure stops moving once a record is set.
 */
export function bestMonth(entries: string[]): { count: number; label: string } {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const prefix = e.slice(0, 7); // 'YYYY-MM'
    counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
  }

  let best = '';
  for (const [month, count] of counts) {
    if (best === '' || count > counts.get(best)!) best = month;
  }
  if (best === '') return { count: 0, label: '—' };

  const [year, month] = best.split('-').map(Number);
  const label = new Date(year, month - 1, 1).toLocaleString(uiLocale(), { month: 'short', year: 'numeric' });
  return { count: counts.get(best)!, label };
}

/**
 * One label per month, spanning the columns that month covers. `step` is how
 * many days a column holds: 7 for the heatmap's week columns, 1 for the table's
 * day columns. Months narrower than two columns get no label rather than an
 * unreadable sliver.
 */
export function monthSpans(days: string[], step = 7): { label: string; span: number }[] {
  const spans: { label: string; span: number }[] = [];
  for (let col = 0; col * step < days.length; col++) {
    const last = spans[spans.length - 1];
    const label = parseDate(days[col * step]).toLocaleString(uiLocale(), { month: 'short' });
    if (last && last.label === label) last.span++;
    else spans.push({ label, span: 1 });
  }
  return spans.map(s => ({ label: s.span >= 2 ? s.label : '', span: s.span }));
}
