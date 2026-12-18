import { App, Keymap, Modal } from 'obsidian';
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { HabitData, HabitsSettings } from './types';
import { HabitStore } from './HabitStore';
import { CalendarView } from './components/CalendarView';
import { BarChart } from './components/BarChart';
import { HabitStats } from './components/HabitStats';
import { formatDate } from './computations';

/** preact/compat's createRoot has no exported Root type. */
type Root = ReturnType<typeof createRoot>;

/** Re-reads the habit from the store so clicks inside the modal update the view. */
function useLiveHabit(store: HabitStore, initial: HabitData): HabitData {
  const [habit, setHabit] = useState(initial);
  useEffect(() => {
    const handler = () => setHabit(store.getOne(initial.file.path) ?? initial);
    store.on('updated', handler);
    return () => store.off('updated', handler);
  }, [store, initial]);
  return habit;
}

interface StatsContentProps {
  habit: HabitData;
  settings: HabitsSettings;
  store: HabitStore;
  today: string;
  onOpenFile: (evt: React.MouseEvent<HTMLElement>) => void;
}

function StatsContent({ habit: initialHabit, settings, store, today, onOpenFile }: StatsContentProps) {
  const habit = useLiveHabit(store, initialHabit);

  return (
    <div className="tvh-modal-content">
      <div className="tvh-modal-habit-title">
        <span className="tvh-dot tvh-dot-lg" style={{ backgroundColor: habit.color }} />
        <button
          className="tvh-title"
          title={`Open ${habit.file.basename}.md`}
          onClick={onOpenFile}
        >
          {habit.title}
        </button>
      </div>

      <CalendarView habit={habit} months={3} startWeekOn={settings.startWeekOn} store={store} today={today} />

      <BarChart habits={[habit]} months={6} today={today} />

      <HabitStats habit={habit} today={today} startWeekOn={settings.startWeekOn} />
    </div>
  );
}

export class StatsModal extends Modal {
  private root: Root | null = null;
  private readonly habit: HabitData;
  private readonly settings: HabitsSettings;
  private readonly store: HabitStore;

  constructor(app: App, habit: HabitData, settings: HabitsSettings, store: HabitStore) {
    super(app);
    this.habit = habit;
    this.settings = settings;
    this.store = store;
    this.modalEl.addClass('tvh-stats-modal');
  }

  /** Mod-click opens in a new tab, matching how links behave everywhere else. */
  private openFile(evt: React.MouseEvent<HTMLElement>) {
    this.close();
    this.app.workspace
      .getLeaf(Keymap.isModEvent(evt))
      .openFile(this.habit.file);
  }

  onOpen() {
    this.root = createRoot(this.contentEl);
    const today = formatDate(new Date());
    this.root.render(
      <StatsContent
        habit={this.habit}
        settings={this.settings}
        store={this.store}
        today={today}
        onOpenFile={evt => this.openFile(evt)}
      />,
    );
  }

  onClose() {
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }
}
