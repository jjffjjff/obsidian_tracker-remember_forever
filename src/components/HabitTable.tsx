import { Fragment } from 'react';   // aliased to preact/compat by esbuild
import { HabitData } from '../types';
import { HabitStore } from '../HabitStore';
import { HabitLabel } from './HabitLabel';
import { StatsButton } from './StatsButton';
import {
  addDays, buildDays, getGraceDates, monthSpans, parseDate,
} from '../computations';

interface Props {
  habits: HabitData[];
  today: string;
  daysToShow: number;
  showStreaks: boolean;
  showGoals: boolean;
  startWeekOn: 'Mon' | 'Sun';
  store: HabitStore;
  onOpenFile: (habit: HabitData, evt: React.MouseEvent<HTMLElement>) => void;
  onOpenStats: (habit: HabitData) => void;
}

/**
 * Saturday and Sunday from the real weekday, never weekdayIndex(): that helper
 * rotates by startWeekOn, so with startWeekOn: 'Sun' an index test would shade
 * Friday and Saturday.
 */
function isWeekend(date: string): boolean {
  const day = parseDate(date).getDay();
  return day === 0 || day === 6;
}

/**
 * Every habit against one shared day axis. Newest day is the rightmost column;
 * the scroller is anchored there by `dir="rtl"`, not by a layout effect, which
 * silently did nothing when the container had no width at mount.
 */
export function HabitTable({
  habits, today, daysToShow, showStreaks, showGoals, startWeekOn, store, onOpenFile, onOpenStats,
}: Props) {
  // startWeekOn reaches the labels, where a weekly goal needs to know when the
  // week turns over. The axis itself is a plain day run, so buildDays never
  // consults it, and isWeekend reads the real weekday rather than a rotated index.
  const days = buildDays(today, daysToShow, false, startWeekOn);
  // Name column, one column per day, then the stats tail. Set inline because N is
  // dynamic. The label track is a var so the sidebar can cap it: it is one shared
  // column, so an uncapped `auto` lets the widest name and goal squeeze the cells
  // out of every row at once.
  const gridTemplateColumns =
    `var(--tvh-table-label-col, auto) repeat(${days.length}, var(--tvh-table-cell)) auto`;

  return (
    <div className="tvh-table-scroller" dir="rtl">
      <div className="tvh-table" style={{ gridTemplateColumns }}>
        <div className="tvh-table-corner" />
        {monthSpans(days, 1).map((s, i) => (
          <div key={i} className="tvh-table-month" style={{ gridColumn: `span ${s.span}` }}>
            {s.label}
          </div>
        ))}
        <div className="tvh-table-tail" />

        <div className="tvh-table-corner" />
        {days.map(date => (
          <div key={date} className={isWeekend(date) ? 'tvh-table-day weekend' : 'tvh-table-day'}>
            {parseDate(date).getDate()}
          </div>
        ))}
        <div className="tvh-table-tail" />

        {habits.map(habit => {
          // Built once per habit: a year-long row would otherwise rescan every
          // entry per cell.
          const doneDates = new Set(habit.entries);
          const graceDates = getGraceDates(habit.entries, habit.maxGap);
          return (
            // Fragment, not <>, because each habit's 1 + N children need a key
            // and shorthand fragments cannot take one.
            <Fragment key={habit.file.path}>
              <div className="tvh-table-label">
                <HabitLabel
                  habit={habit}
                  today={today}
                  showStreaks={showStreaks}
                  showGoals={showGoals}
                  startWeekOn={startWeekOn}
                  showStats={false}
                  onOpenFile={evt => onOpenFile(habit, evt)}
                  onOpenStats={() => onOpenStats(habit)}
                />
              </div>
              {days.map(date => {
                const done = doneDates.has(date);
                const grace = !done && graceDates.has(date);
                // Runs read as one bar by dropping the radius where a
                // completion continues. One button per day survives, so
                // clicking mid-run still toggles that single day.
                const prevDone = doneDates.has(addDays(date, -1));
                const nextDone = doneDates.has(addDays(date, 1));
                return (
                  <button
                    key={`${habit.file.path}:${date}`}
                    className={[
                      'tvh-cell',
                      done ? 'done' : '',
                      grace ? 'grace' : '',
                      isWeekend(date) ? 'weekend' : '',
                      done && prevDone ? 'run-l' : '',
                      done && nextDone ? 'run-r' : '',
                      date === today ? 'today' : '',
                    ].filter(Boolean).join(' ')}
                    style={(done || grace) ? { backgroundColor: habit.color } : undefined}
                    title={date}
                    onClick={() => store.toggle(habit.file, date)}
                    aria-label={`${habit.title} ${date}${done ? ' (done)' : ''}`}
                  />
                );
              })}
              <div className="tvh-table-tail">
                <StatsButton habit={habit} onClick={() => onOpenStats(habit)} />
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
