import { HabitData } from '../types';
import { HabitStore } from '../HabitStore';
import { formatDate, parseDate, getGraceDates, uiLocale } from '../computations';
import { useState } from 'react';

interface Props {
  habit: HabitData;
  months: number;
  startWeekOn: 'Mon' | 'Sun';
  store: HabitStore;
  today: string;
}

function getMonthGrid(year: number, month: number, startWeekOn: 'Mon' | 'Sun'): (string | null)[] {
  const firstDay = new Date(year, month, 1);
  const dow = firstDay.getDay(); // 0=Sun
  const startOffset = startWeekOn === 'Mon' ? (dow === 0 ? 6 : dow - 1) : dow;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (string | null)[] = Array(startOffset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(formatDate(new Date(year, month, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function CalendarView({ habit, months, startWeekOn, store, today }: Props) {
  const [toggling, setToggling] = useState(false);
  const doneDates = new Set(habit.entries);
  const graceDates = getGraceDates(habit.entries, habit.maxGap);
  const weekdays = startWeekOn === 'Mon'
    ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
    : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const todayDate = parseDate(today);
  const monthList: { year: number; month: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth() - i, 1);
    monthList.push({ year: d.getFullYear(), month: d.getMonth() });
  }

  const handleCellClick = async (date: string) => {
    if (toggling || date > today) return;
    setToggling(true);
    await store.toggle(habit.file, date);
    setToggling(false);
  };

  return (
    <div className="tvh-calendar">
      {monthList.map(({ year, month }) => {
        const cells = getMonthGrid(year, month, startWeekOn);
        return (
          <div key={`${year}-${month}`} className="tvh-calendar-month">
            <div className="tvh-calendar-month-label">
              {new Date(year, month, 1).toLocaleString(uiLocale(), { month: 'long', year: 'numeric' })}
            </div>
            <div className="tvh-cal-grid">
              {weekdays.map(wd => (
                <div key={wd} className="tvh-cal-weekday">{wd}</div>
              ))}
              {cells.map((date, idx) => {
                if (!date) {
                  return <div key={`pad-${idx}`} className="tvh-cal-cell empty" />;
                }
                const done = doneDates.has(date);
                const grace = !done && graceDates.has(date);
                const isToday = date === today;
                const future = date > today;
                return (
                  <button
                    key={date}
                    className={[
                      'tvh-cal-cell',
                      done ? 'done' : '',
                      grace ? 'grace' : '',
                      isToday ? 'today' : '',
                      future ? 'future' : '',
                    ].filter(Boolean).join(' ')}
                    style={(done || grace) ? { backgroundColor: habit.color } : undefined}
                    onClick={() => !future && handleCellClick(date)}
                    disabled={future}
                    title={date}
                    aria-label={`${date}${done ? ' done' : ''}`}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
