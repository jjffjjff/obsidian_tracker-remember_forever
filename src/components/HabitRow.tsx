import { HabitData, HabitsSettings } from '../types';
import { HabitStore } from '../HabitStore';
import { HabitLabel } from './HabitLabel';
import { HabitGrid, HEATMAP_CELL, HEATMAP_GAP } from './HabitGrid';
import { daysThatFill } from '../computations';

interface Props {
  habit: HabitData;
  settings: HabitsSettings;
  store: HabitStore;
  today: string;
  /** Usable width of the grid in px. 0 = not measured yet. */
  gridWidth: number;
  onOpenStats: () => void;
  onOpenFile: (evt: React.MouseEvent<HTMLElement>) => void;
}

/**
 * One habit in the sidebar's heatmap layout: its name block stacked above its
 * own grid. The row layout no longer comes through here — it renders every
 * habit into one shared HabitTable instead of a component per habit.
 */
export function HabitRow({ habit, settings, store, today, gridWidth, onOpenStats, onOpenFile }: Props) {
  return (
    <div className="tvh-row-stacked">
      <div className="tvh-row-header">
        <HabitLabel
          habit={habit}
          today={today}
          showStreaks={settings.showStreaks}
          showGoals={settings.showGoals}
          startWeekOn={settings.startWeekOn}
          onOpenFile={onOpenFile}
          onOpenStats={onOpenStats}
        />
      </div>
      <HabitGrid
        habit={habit}
        today={today}
        daysToShow={daysThatFill(gridWidth || 200, today, settings.startWeekOn, HEATMAP_CELL, HEATMAP_GAP)}
        startWeekOn={settings.startWeekOn}
        store={store}
      />
    </div>
  );
}
