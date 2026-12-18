import type { TFile } from 'obsidian';

export type SidebarLayout = 'heatmap' | 'row';

export interface HabitsSettings {
  /** Every folder scanned for habit files; subfolders of each are included. */
  habitsFolders: string[];
  /**
   * Habit filenames without .md, in display order. Keyed by basename to match
   * how codeblocks name habits. Names with no habit behind them are ignored
   * rather than pruned: a Syncthing vault can be briefly missing a file, and
   * dropping the entry then would lose the position for good.
   */
  habitOrder: string[];
  startWeekOn: 'Mon' | 'Sun';
  showStreaks: boolean;
  showGoals: boolean;
  sidebarLayout: SidebarLayout;
}

export const DEFAULT_SETTINGS: HabitsSettings = {
  habitsFolders: ['Habits'],
  habitOrder: [],
  startWeekOn: 'Mon',
  showStreaks: true,
  showGoals: true,
  sidebarLayout: 'heatmap',
};

export interface HabitData {
  file: TFile;
  title: string;
  color: string;
  maxGap: number;
  goal: number;
  goalPeriod: 'day' | 'week' | 'month';
  entries: string[];  // YYYY-MM-DD, sorted ascending
}

export interface CodeblockConfig {
  habits?: string[];               // filenames without .md; omit = all
  view: 'calendar' | 'bar' | 'streak' | 'heatmap' | 'table';
  months: number;
  /** heatmap only: stat cards under each habit's grid. */
  stats: boolean;
}

export const DEFAULT_CODEBLOCK_CONFIG: Omit<CodeblockConfig, 'habits'> = {
  view: 'calendar',
  months: 3,
  stats: false,
};
