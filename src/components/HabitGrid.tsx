import { HabitData } from '../types';
import { HabitStore } from '../HabitStore';
import { addDays, buildDays, getGraceDates, monthSpans } from '../computations';

/** Cell and gap sizes, mirrored by .tvh-heatmap in styles.css. */
export const HEATMAP_CELL = 10;
export const HEATMAP_GAP = 2;
/** Ceiling on a stretched cell, so a wide note gets a heatmap and not paving slabs. */
const BLOCK_CELL_MAX = 20;

interface Props {
  habit: HabitData;
  today: string;
  daysToShow: number;
  startWeekOn: 'Mon' | 'Sun';
  store: HabitStore;
  /**
   * Full-width note context: columns stretch to share whatever width there is,
   * and months are labelled above them. Off is the sidebar, where cells are a
   * fixed 10px and the panel's measured width decides how many days fit.
   */
  block?: boolean;
}

export function HabitGrid({
  habit, today, daysToShow, startWeekOn, store, block = false,
}: Props) {
  // Built once: a year of history would otherwise scan every entry per cell.
  const doneDates = new Set(habit.entries);
  const graceDates = getGraceDates(habit.entries, habit.maxGap);
  const windowStart = addDays(today, -(daysToShow - 1));
  // Padded to whole weeks so the seven rows line up with weekdays. The leading
  // days that fall outside the window render blank.
  const days = buildDays(today, daysToShow, true, startWeekOn);

  // Columns share the width, so the cap has to come from the column count: without
  // it a year of history in a wide note would stretch to 40px cells.
  const maxWidth = block
    ? Math.ceil(days.length / 7) * (BLOCK_CELL_MAX + HEATMAP_GAP)
    : undefined;

  const grid = (
    <div
      className={block ? 'tvh-heatmap tvh-heatmap-fluid' : 'tvh-heatmap'}
      style={maxWidth ? { maxWidth } : undefined}
    >
      {days.map(date => {
        if (date < windowStart || date > today) {
          return <div key={date} className="tvh-cell blank" />;
        }
        const done = doneDates.has(date);
        const grace = !done && graceDates.has(date);
        return (
          <button
            key={date}
            className={[
              'tvh-cell',
              done ? 'done' : '',
              grace ? 'grace' : '',
              date === today ? 'today' : '',
            ].filter(Boolean).join(' ')}
            style={(done || grace) ? { backgroundColor: habit.color } : undefined}
            title={date}
            onClick={() => store.toggle(habit.file, date)}
            aria-label={`${habit.title} ${date}${done ? ' (done)' : ''}`}
          />
        );
      })}
    </div>
  );

  if (!block) return grid;

  return (
    <div style={{ maxWidth }}>
      <div className="tvh-month-labels tvh-month-labels-fluid">
        {monthSpans(days).map((s, i) => (
          <span
            key={i}
            style={{ gridColumn: `span ${s.span}` }}
          >
            {s.label}
          </span>
        ))}
      </div>
      {grid}
    </div>
  );
}
