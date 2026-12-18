import {
  formatDate,
  addDays,
  daysBetween,
  calculateStreak,
  getGraceDates,
  calculateGoalProgress,
  bestMonth,
  normalizeDate,
  normalizeEntries,
  longestStreak,
  daysThatFill,
  buildDays,
  weekdayIndex,
  normalizeFolders,
  monthSpans,
} from '../src/computations';

describe('formatDate', () => {
  it('formats a Date as YYYY-MM-DD', () => {
    expect(formatDate(new Date(2026, 5, 27))).toBe('2026-06-27'); // month is 0-indexed
  });
});

describe('addDays', () => {
  it('adds positive days', () => {
    expect(addDays('2026-06-27', 3)).toBe('2026-06-30');
  });
  it('crosses month boundary', () => {
    expect(addDays('2026-06-30', 2)).toBe('2026-07-02');
  });
  it('subtracts days when negative', () => {
    expect(addDays('2026-07-02', -1)).toBe('2026-07-01');
  });
});

describe('daysBetween', () => {
  it('returns 0 for same date', () => {
    expect(daysBetween('2026-07-02', '2026-07-02')).toBe(0);
  });
  it('returns 1 for adjacent dates regardless of order', () => {
    expect(daysBetween('2026-07-01', '2026-07-02')).toBe(1);
    expect(daysBetween('2026-07-02', '2026-07-01')).toBe(1);
  });
  it('returns correct count across months', () => {
    expect(daysBetween('2026-06-28', '2026-07-02')).toBe(4);
  });
});

describe('calculateStreak', () => {
  const TODAY = '2026-07-02';

  it('returns 0 for empty entries', () => {
    expect(calculateStreak([], TODAY, 0)).toBe(0);
  });

  it('counts a single entry on today', () => {
    expect(calculateStreak(['2026-07-02'], TODAY, 0)).toBe(1);
  });

  it('counts yesterday entry (maxGap=0, today not yet done)', () => {
    expect(calculateStreak(['2026-07-01'], TODAY, 0)).toBe(1);
  });

  it('breaks streak when gap > maxGap+1 (maxGap=0)', () => {
    // last entry was 2 days ago → gap=2, maxGap+1=1 → break
    expect(calculateStreak(['2026-06-30'], TODAY, 0)).toBe(0);
  });

  it('allows gap within maxGap (maxGap=1)', () => {
    // last entry 2 days ago → gap=2, maxGap+1=2 → ok
    expect(calculateStreak(['2026-06-30'], TODAY, 1)).toBe(1);
  });

  it('counts consecutive chain with maxGap=0', () => {
    const entries = ['2026-06-30', '2026-07-01', '2026-07-02'];
    expect(calculateStreak(entries, TODAY, 0)).toBe(3);
  });

  it('breaks chain on gap=2 with maxGap=0', () => {
    // 06-28 and 06-30: gap=2, maxGap+1=1 → chain breaks at 06-28
    const entries = ['2026-06-28', '2026-06-30', '2026-07-01', '2026-07-02'];
    expect(calculateStreak(entries, TODAY, 0)).toBe(3); // only 06-30, 07-01, 07-02
  });

  it('allows chain gap with maxGap=2', () => {
    // 06-28 and 06-30: gap=2, maxGap+1=3 → allowed
    const entries = ['2026-06-28', '2026-06-30', '2026-07-02'];
    expect(calculateStreak(entries, TODAY, 2)).toBe(3);
  });
});

describe('getGraceDates', () => {
  it('returns empty set when no gaps', () => {
    const entries = ['2026-07-01', '2026-07-02'];
    expect(getGraceDates(entries, 0).size).toBe(0);
  });

  it('returns in-between dates for gap within maxGap', () => {
    // 06-30 to 07-02: 07-01 is the grace date (gap=2, maxGap=1 → allowed)
    const entries = ['2026-06-30', '2026-07-02'];
    const grace = getGraceDates(entries, 1);
    expect(grace.has('2026-07-01')).toBe(true);
    expect(grace.size).toBe(1);
  });

  it('does not add grace dates for gap exceeding maxGap', () => {
    // 06-28 to 07-02: gap=4, maxGap=1 → too large, no grace
    const entries = ['2026-06-28', '2026-07-02'];
    expect(getGraceDates(entries, 1).size).toBe(0);
  });
});

describe('calculateGoalProgress', () => {
  it('counts daily goal (today)', () => {
    const result = calculateGoalProgress(['2026-07-02', '2026-07-01'], 1, 'day', '2026-07-02', 'Mon');
    expect(result).toEqual({ completed: 1, target: 1 });
  });

  it('counts weekly goal (Mon week containing 2026-07-02 = Mon 2026-06-29 to Sun 2026-07-05)', () => {
    const entries = ['2026-06-29', '2026-07-01', '2026-07-02'];
    const result = calculateGoalProgress(entries, 3, 'week', '2026-07-02', 'Mon');
    expect(result).toEqual({ completed: 3, target: 3 });
  });

  it('counts monthly goal', () => {
    const entries = ['2026-07-01', '2026-07-02', '2026-06-30']; // 06-30 is previous month
    const result = calculateGoalProgress(entries, 5, 'month', '2026-07-02', 'Mon');
    expect(result).toEqual({ completed: 2, target: 5 });
  });
});

describe('bestMonth', () => {
  it('returns a placeholder for no entries', () => {
    expect(bestMonth([])).toEqual({ count: 0, label: '—' });
  });

  it('picks the month with the most entries', () => {
    const entries = ['2026-06-01', '2026-06-02', '2026-07-01'];
    expect(bestMonth(entries).count).toBe(2);
    expect(bestMonth(entries).label).toMatch(/2026/);
  });

  it('keeps the earliest month on a tie, so a set record stops moving', () => {
    const entries = ['2026-06-01', '2026-07-01'];
    // The obsidian mock pins uiLocale() to 'en', so this is machine-independent.
    expect(bestMonth(entries).label).toBe('Jun 2026');
  });
});

describe('normalizeDate', () => {
  it('passes through a well-formed string', () => {
    expect(normalizeDate('2026-08-05')).toBe('2026-08-05');
  });

  it('pads an unpadded date instead of dropping it', () => {
    expect(normalizeDate('2026-8-5')).toBe('2026-08-05');
  });

  it('converts a Date object from the YAML parser', () => {
    expect(normalizeDate(new Date(2026, 7, 5))).toBe('2026-08-05');
  });

  it('keeps the date part of a timestamp', () => {
    expect(normalizeDate('2026-08-05T10:30:00')).toBe('2026-08-05');
  });

  it('returns null for junk', () => {
    expect(normalizeDate('not a date')).toBe(null);
    expect(normalizeDate(42)).toBe(null);
    expect(normalizeDate(null)).toBe(null);
    expect(normalizeDate(new Date('nope'))).toBe(null);
  });
});

describe('normalizeFolders', () => {
  it('strips surrounding slashes and spaces from each entry', () => {
    expect(normalizeFolders([' /Habits/ '])).toEqual(['Habits']);
    expect(normalizeFolders(['Areas/Health/Habits/'])).toEqual(['Areas/Health/Habits']);
  });

  it('drops entries that normalize to nothing', () => {
    expect(normalizeFolders(['/', '  ', 'Habits'])).toEqual(['Habits']);
  });
});

describe('longestStreak', () => {
  it('returns 0 for no entries', () => {
    expect(longestStreak([], 0)).toBe(0);
  });

  it('finds the longest consecutive run', () => {
    const entries = ['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-10', '2026-07-11'];
    expect(longestStreak(entries, 0)).toBe(3);
  });

  it('bridges gaps within maxGap', () => {
    const entries = ['2026-07-01', '2026-07-03', '2026-07-05'];
    expect(longestStreak(entries, 0)).toBe(1);
    expect(longestStreak(entries, 1)).toBe(3);
  });

});

// The streak and rate functions take entries as normalizeEntries leaves them and
// re-check nothing, so duplicates have to be collapsed here or they inflate
// every figure downstream.
describe('normalizeEntries', () => {
  it('collapses duplicates', () => {
    expect(normalizeEntries(['2026-07-01', '2026-07-01'])).toEqual(['2026-07-01']);
    expect(normalizeEntries(Array.from({ length: 60 }, () => '2026-07-02'))).toEqual(['2026-07-02']);
  });

  it('sorts ascending', () => {
    expect(normalizeEntries(['2026-07-03', '2026-07-01'])).toEqual(['2026-07-01', '2026-07-03']);
  });

  it('drops what it cannot parse, and pads what it can', () => {
    expect(normalizeEntries(['2026-8-5', 'not a date', null, '2026-13-40'])).toEqual(['2026-08-05']);
  });

  it('is empty for anything that is not a list', () => {
    expect(normalizeEntries(undefined)).toEqual([]);
    expect(normalizeEntries('2026-07-01')).toEqual([]);
  });
});

// Downstream figures stay correct once the input is normalized.
describe('duplicate entries, after normalizing', () => {
  it('does not inflate the streak', () => {
    const entries = normalizeEntries(['2026-07-02', '2026-07-02']);
    expect(calculateStreak(entries, '2026-07-02', 0)).toBe(1);
    expect(longestStreak(entries, 0)).toBe(1);
  });

  it('does not inflate the best month', () => {
    const entries = normalizeEntries(Array.from({ length: 60 }, () => '2026-07-02'));
    expect(bestMonth(entries).count).toBe(1);
  });
});


describe('normalizeFolders', () => {
  it('cleans, dedupes and drops blanks', () => {
    expect(normalizeFolders(['Habits/', ' /Habits ', '', '  ', 'Areas/health']))
      .toEqual(['Habits', 'Areas/health']);
  });

  it('falls back to Habits rather than matching nothing', () => {
    expect(normalizeFolders([])).toEqual(['Habits']);
    expect(normalizeFolders(['', '   '])).toEqual(['Habits']);
    expect(normalizeFolders(undefined)).toEqual(['Habits']);
  });

  it('accepts a bare string from an older config', () => {
    expect(normalizeFolders('Habits')).toEqual(['Habits']);
  });
});

describe('weekdayIndex', () => {
  it('is 0 on the first day of the week', () => {
    // 2026-08-03 is a Monday
    expect(weekdayIndex('2026-08-03', 'Mon')).toBe(0);
    expect(weekdayIndex('2026-08-09', 'Mon')).toBe(6); // Sunday
    expect(weekdayIndex('2026-08-09', 'Sun')).toBe(0);
  });
});

describe('buildDays', () => {
  it('returns exactly the window when not padding', () => {
    const days = buildDays('2026-08-08', 5, false, 'Mon');
    expect(days).toEqual(['2026-08-04', '2026-08-05', '2026-08-06', '2026-08-07', '2026-08-08']);
  });

  it('pads to whole weeks so rows align to weekdays', () => {
    // 2026-08-08 is a Saturday
    const days = buildDays('2026-08-08', 10, true, 'Mon');
    expect(days.length % 7).toBe(0);
    expect(weekdayIndex(days[0], 'Mon')).toBe(0);
    expect(days[days.length - 1]).toBe('2026-08-09'); // end of today's week
  });
});

describe('daysThatFill', () => {
  const cell = 10, gap = 2;

  it('fills the width in whole weeks ending on today', () => {
    // 281px / 12px = 23 columns; today (Sat) leaves 1 trailing day
    expect(daysThatFill(281, '2026-08-08', 'Mon', cell, gap)).toBe(23 * 7 - 1);
  });

  it('grows with the panel', () => {
    const narrow = daysThatFill(176, '2026-08-08', 'Mon', cell, gap);
    const wide = daysThatFill(496, '2026-08-08', 'Mon', cell, gap);
    expect(wide).toBeGreaterThan(narrow);
  });

  it('never drops below a single week', () => {
    expect(daysThatFill(0, '2026-08-08', 'Mon', cell, gap)).toBe(7);
    expect(daysThatFill(5, '2026-08-08', 'Mon', cell, gap)).toBe(7);
  });
});

describe('monthSpans', () => {
  const range = (start: string, n: number) =>
    Array.from({ length: n }, (_, i) => addDays(start, i));

  it('defaults to week columns, matching the heatmap', () => {
    // 5 week columns from Mon 2026-06-08 (06-08, -15, -22, -29, 07-06):
    // 4 land in June, 1 in July.
    const spans = monthSpans(range('2026-06-08', 35));
    expect(spans).toEqual([
      { label: 'Jun', span: 4 },
      { label: '', span: 1 },
    ]);
  });

  it('labels each month once when stepping by day', () => {
    // 2026-06-28..2026-07-04: 3 days of June, 4 of July
    const spans = monthSpans(range('2026-06-28', 7), 1);
    expect(spans).toEqual([
      { label: 'Jun', span: 3 },
      { label: 'Jul', span: 4 },
    ]);
  });

  it('suppresses a label for a month narrower than two columns', () => {
    const spans = monthSpans(range('2026-06-30', 5), 1);
    expect(spans[0]).toEqual({ label: '', span: 1 });
  });

  it('returns one span for a range inside a single month', () => {
    expect(monthSpans(range('2026-06-05', 10), 1)).toEqual([
      { label: 'Jun', span: 10 },
    ]);
  });

  it('spans always sum to the column count', () => {
    const spans = monthSpans(range('2026-01-15', 200), 1);
    expect(spans.reduce((n, s) => n + s.span, 0)).toBe(200);
  });
});
