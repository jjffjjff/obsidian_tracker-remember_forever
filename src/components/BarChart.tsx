import { HabitData } from '../types';
import { parseDate, uiLocale } from '../computations';

interface Props {
  habits: HabitData[];
  months: number;
  today: string;
}

/** Entries per 'YYYY-MM', in one pass instead of a filter per month. */
function countsByMonth(entries: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const key = e.slice(0, 7);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function buildMonthlyData(habits: HabitData[], months: number, today: string) {
  const todayDate = parseDate(today);
  const perHabit = habits.map(h => countsByMonth(h.entries));
  const data = [];

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    data.push({
      label: d.toLocaleString(uiLocale(), { month: 'short', year: '2-digit' }),
      counts: perHabit.map(m => m.get(key) ?? 0),
    });
  }

  // `months` is a ceiling, not a promise: empty months before the first entry are
  // dead width, so the axis starts where the data does. Trailing empty months stay
  // — "nothing yet this month" is a real reading.
  const firstWithData = data.findIndex(d => d.counts.some(c => c > 0));
  return firstWithData > 0 ? data.slice(firstWithData) : data;
}

/**
 * Axis top and tick step, chosen so every tick is a whole number: four steps of
 * `step` always land on integers, and the top is never below 1 (an all-zero
 * chart would otherwise divide by zero).
 */
function axisScale(max: number): { top: number; ticks: number[] } {
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * 4;
  return { top, ticks: [0, step, step * 2, step * 3, top] };
}

export function BarChart({ habits, months, today }: Props) {
  const data = buildMonthlyData(habits, months, today);

  // One habit only: a single line across several series reads as everyone's
  // target when it is only the first habit's.
  const only = habits.length === 1 ? habits[0] : undefined;
  const goalLine = only?.goalPeriod === 'month'
    ? only.goal
    // A weekly goal averages 4.33 weeks to a month.
    : only?.goalPeriod === 'week'
    ? Math.round(only.goal * 4.33)
    : undefined;

  const peak = Math.max(0, ...data.flatMap(d => d.counts), goalLine ?? 0);
  const { top, ticks } = axisScale(peak);
  const pct = (value: number) => `${(value / top) * 100}%`;

  return (
    <div className="tvh-bars">
      <div className="tvh-bars-axis">
        {ticks.map(t => (
          <span key={t} style={{ bottom: pct(t) }}>{t}</span>
        ))}
      </div>

      <div className="tvh-bars-body">
        <div className="tvh-bars-plot">
          {ticks.map(t => (
            <div key={t} className="tvh-bars-gridline" style={{ bottom: pct(t) }} />
          ))}
          {goalLine !== undefined && (
            <div className="tvh-bars-goal" style={{ bottom: pct(goalLine) }} title={`Goal ${goalLine}/month`} />
          )}
          {data.map(({ label, counts }) => (
            <div key={label} className="tvh-bars-month">
              {counts.map((count, idx) => (
                // The slot is full height so a zero-count month is still hoverable.
                <div
                  key={habits[idx].file.path}
                  className="tvh-bars-slot"
                  title={`${habits[idx].title} · ${label}: ${count}`}
                >
                  <div
                    className="tvh-bars-fill"
                    style={{ height: pct(count), backgroundColor: habits[idx].color }}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="tvh-bars-labels">
          {data.map(({ label }) => <span key={label}>{label}</span>)}
        </div>
      </div>

      {habits.length > 1 && (
        <div className="tvh-bars-legend">
          {habits.map(habit => (
            <span key={habit.file.path}>
              <i className="tvh-dot" style={{ backgroundColor: habit.color }} />
              {habit.title}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
