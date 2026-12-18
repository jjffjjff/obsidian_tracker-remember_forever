import { HabitData } from '../types';
import { StatsButton } from './StatsButton';
import { calculateGoalProgress, calculateStreak } from '../computations';

interface Props {
  habit: HabitData;
  today: string;
  showStreaks: boolean;
  showGoals: boolean;
  startWeekOn: 'Mon' | 'Sun';
  /** Off when the caller draws the button itself, as the table's tail does. */
  showStats?: boolean;
  onOpenFile: (evt: React.MouseEvent<HTMLElement>) => void;
  onOpenStats: () => void;
}

/**
 * The name block every habit view puts beside its grid: colour dot, title,
 * goal, streak, stats button. The spacer pushes the badges to the trailing edge,
 * so they line up down the column however long the titles are.
 *
 * Both callers wrap this in their own flex container — .tvh-row-header stacked
 * above a heatmap, .tvh-table-label as the table's sticky first column — so the
 * layout belongs to them and the contents belong here.
 */
export function HabitLabel({
  habit, today, showStreaks, showGoals, startWeekOn, showStats = true, onOpenFile, onOpenStats,
}: Props) {
  const streak = calculateStreak(habit.entries, today, habit.maxGap);
  // 'x/1 today' is noise on a plain daily habit; a real target is worth showing.
  const showGoal = showGoals && (habit.goalPeriod !== 'day' || habit.goal > 1);
  const goal = showGoal
    ? calculateGoalProgress(habit.entries, habit.goal, habit.goalPeriod, today, startWeekOn)
    : null;

  return (
    <>
      <span className="tvh-dot" style={{ backgroundColor: habit.color }} />
      <button
        className="tvh-title"
        title={`Open ${habit.file.basename}.md`}
        onClick={onOpenFile}
      >
        {habit.title}
      </button>
      {/* Before the badge, not after it: the name is the only item that can
          shrink, so anything sitting between it and the slack crushes it into a
          sliver on a narrow panel while keeping its own width. */}
      <span className="tvh-spacer" />
      {/* Goal then streak, so the streak always sits nearest the grid. Both are
          fixed-width and packed against the trailing edge, which is what aligns
          them down the list. The goal is simply dropped when there is none: its
          slot is measured from the streak's left edge, so leaving it out gives
          the width back to the title without moving anyone else's badge. */}
      {goal && (
        // Just the ratio: the period spelled out ran to 70px, which in a shared
        // grid column is 70px taken off every habit's cells, not only this one's.
        <span
          className="tvh-goal-text"
          title={`${goal.completed}/${goal.target}${period(habit.goalPeriod)}`}
        >
          {goal.completed}/{goal.target}
        </span>
      )}
      {/* The streak, unlike the goal, holds its slot even at zero: it is the last
          item, so dropping it would let a goal slide into its place and break the
          goal column on any habit that has a target but no live streak. */}
      {showStreaks && (
        <span
          className="tvh-streak-badge"
          title={habit.maxGap > 0 ? 'completions in current chain' : 'consecutive days'}
        >
          {streak > 0 ? `🔗 ${streak}` : ''}
        </span>
      )}
      {showStats && <StatsButton habit={habit} onClick={onOpenStats} />}
    </>
  );
}

function period(goalPeriod: HabitData['goalPeriod']): string {
  return goalPeriod === 'day' ? ' today' : ` this ${goalPeriod}`;
}
