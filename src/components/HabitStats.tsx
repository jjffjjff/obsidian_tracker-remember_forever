import { HabitData } from '../types';
import {
  bestMonth,
  calculateStreak,
  calculateGoalProgress,
  longestStreak,
} from '../computations';

interface Props {
  habit: HabitData;
  today: string;
  startWeekOn: 'Mon' | 'Sun';
}

/**
 * The numbers that quantify what a grid shows. Used under a heatmap, in the
 * streak cards and in the stats modal, so the three can never report different
 * figures.
 */
export function HabitStats({ habit, today, startWeekOn }: Props) {
  const current = calculateStreak(habit.entries, today, habit.maxGap);
  const longest = longestStreak(habit.entries, habit.maxGap);
  const best = bestMonth(habit.entries);
  const goal = calculateGoalProgress(habit.entries, habit.goal, habit.goalPeriod, today, startWeekOn);
  // With a grace window a streak counts completions in the chain, not calendar days.
  const unit = habit.maxGap > 0 ? 'completions' : 'days';
  // 'x/1 today' is noise on a plain daily habit; a real target is worth showing.
  const showGoal = habit.goalPeriod !== 'day' || habit.goal > 1;

  return (
    <div className="tvh-stat-grid">
      <StatItem label="Current streak" value={current} sub={unit} />
      <StatItem label="Longest streak" value={longest} sub={unit} />
      <StatItem label="Best month" value={best.count} sub={best.label} />
      {showGoal && (
        <StatItem
          label={habit.goalPeriod === 'day' ? 'Goal today' : `Goal this ${habit.goalPeriod}`}
          value={`${goal.completed}/${goal.target}`}
        />
      )}
    </div>
  );
}

function StatItem({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="tvh-stat-card">
      <div className="tvh-stat-label">{label}</div>
      <div className="tvh-stat-value">{value}</div>
      {sub && <div className="tvh-stat-sub">{sub}</div>}
    </div>
  );
}
