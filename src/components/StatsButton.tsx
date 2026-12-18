import { HabitData } from '../types';
import { Icon } from './Icon';

interface Props {
  habit: HabitData;
  onClick: () => void;
}

/** Opens the stats modal. Sits in the habit's label, or in the table's tail. */
export function StatsButton({ habit, onClick }: Props) {
  return (
    <button
      className="tvh-chart-btn clickable-icon"
      title="Open stats"
      aria-label={`Open stats for ${habit.title}`}
      onClick={onClick}
    >
      <Icon name="bar-chart-3" />
    </button>
  );
}
