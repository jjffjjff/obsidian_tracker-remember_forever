import { ItemView, Keymap, TFile, WorkspaceLeaf } from 'obsidian';
import { createRoot } from 'react-dom/client';
import { HabitRow } from './components/HabitRow';
import { HabitTable } from './components/HabitTable';
import { Icon } from './components/Icon';
import { SidebarLayout } from './types';
import { formatDate } from './computations';
import type HabitsPlugin from './main';

/** A year of history to scroll back through in the row layout. */
const ROW_DAYS = 365;

/** preact/compat's createRoot has no exported Root type. */
type Root = ReturnType<typeof createRoot>;

export const SIDEBAR_VIEW_TYPE = 'tvh-sidebar';

/**
 * Everything between the measured width and the grid's content box:
 * .tvh-sidebar's 8px each side, plus .tvh-heatmap's 3px each side. Getting this
 * wrong overflows the grid and clips today's column, outline and all.
 */
const GRID_INSET = 16 + 6;

/**
 * Content-box width, matching what ResizeObserver reports. clientWidth would
 * include padding, and Obsidian puts 12px each side on the view container, so
 * mixing the two makes the first render 24px too generous.
 */
/** Assigned round-robin to new habits, skipping colours already in use. */
const HABIT_COLORS = [
  '#39d353', '#58a6ff', '#f0883e', '#a78bfa',
  '#b44fc8', '#2f81f7', '#e3b341', '#ff7b72',
];

function contentWidth(el: HTMLElement): number {
  const cs = getComputedStyle(el);
  return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
}

export class SidebarView extends ItemView {
  private root: Root | null = null;
  private readonly plugin: HabitsPlugin;
  private updatedHandler: () => void;
  private resizeObserver: ResizeObserver | null = null;
  private width = 0;

  constructor(leaf: WorkspaceLeaf, plugin: HabitsPlugin) {
    super(leaf);
    this.plugin = plugin;
    this.updatedHandler = () => this.render();
  }

  getViewType() { return SIDEBAR_VIEW_TYPE; }
  getDisplayText() { return 'Habits'; }
  getIcon() { return 'calendar-check'; }

  async onOpen() {
    const el = this.containerEl.children[1] as HTMLElement;
    this.root = createRoot(el);
    this.width = Math.round(contentWidth(el));
    this.plugin.habitStore.on('updated', this.updatedHandler);

    // The heatmap covers as many days as fit, so a resize changes what it shows.
    // Guarded on the width actually changing, otherwise re-rendering inside an
    // observed element can loop.
    this.resizeObserver = new ResizeObserver(entries => {
      const next = Math.round(entries[0].contentRect.width);
      if (next !== this.width) {
        this.width = next;
        this.render();
      }
    });
    this.resizeObserver.observe(el);

    this.render();
  }

  async onClose() {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.plugin.habitStore.off('updated', this.updatedHandler);
    this.root?.unmount();
    this.root = null;
  }

  /**
   * app.setting is not in the public typings, but it is the only way to land on
   * a specific plugin's tab. Falls back to just opening the dialog.
   */
  private openSettings() {
    const setting = (this.app as any).setting;
    setting?.open?.();
    setting?.openTabById?.(this.plugin.manifest.id);
  }

  /**
   * Mod-click opens in a new tab, matching how links behave everywhere else.
   * preact hands us the native event directly, with no synthetic wrapper to
   * unpack, so this goes straight to Keymap.
   */
  private openHabitFile(file: TFile, evt: React.MouseEvent<HTMLElement>) {
    this.app.workspace
      .getLeaf(Keymap.isModEvent(evt))
      .openFile(file);
  }

  private async setLayout(layout: SidebarLayout) {
    this.plugin.settings.sidebarLayout = layout;
    await this.plugin.saveSettings(); // triggers 'updated' → re-render
  }

  /**
   * New habit note in the first configured folder, then opened for renaming.
   * No name prompt and no `title` key: parseHabitData falls back to the basename,
   * so Obsidian's own rename is the naming UI and the store's rename handler
   * already keeps up. The vault 'create' event redraws this list.
   */
  private async createHabit(): Promise<void> {
    const folder = this.plugin.settings.habitsFolders[0] ?? 'Habits';
    if (!this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder);
    }

    // First unused colour, so a new habit is distinguishable in the bar chart
    // rather than another green among greens.
    const taken = new Set(this.plugin.habitStore.getAll().map(h => h.color));
    const color = HABIT_COLORS.find(c => !taken.has(c)) ?? HABIT_COLORS[0];

    let path = `${folder}/Untitled Habit.md`;
    for (let i = 2; this.app.vault.getAbstractFileByPath(path); i++) {
      path = `${folder}/Untitled Habit ${i}.md`;
    }

    // The knobs are documented in the body, not as YAML comments: the first
    // cell click rewrites the frontmatter through processFrontMatter, which
    // re-serializes the parsed object and would drop them.
    const file = await this.app.vault.create(path, [
      '---',
      `color: "${color}"`,
      'maxGap: 0',
      'goal: 1',
      'goalPeriod: day',
      'entries: []',
      '---',
      '',
      'Rename this note to name the habit. Click cells in the sidebar to log a day.',
      '',
      '- `goal` / `goalPeriod` — how many times per `day`, `week` or `month`.',
      '- `maxGap` — days of grace before a streak breaks. 0 means every day counts.',
      '- `color` — any CSS colour, used by the grid and the bar chart.',
      '',
    ].join('\n'));

    await this.app.workspace.getLeaf(false).openFile(file);
  }

  private render() {
    const habits = this.plugin.habitStore.getAll();
    const today = formatDate(new Date());
    const layout = this.plugin.settings.sidebarLayout;
    this.root?.render(
      <div className="tvh-sidebar">
        <div className="tvh-toolbar">
          <div className="tvh-segmented" role="group" aria-label="Sidebar layout">
            {(['heatmap', 'row'] as SidebarLayout[]).map(value => (
              <button
                key={value}
                className={value === layout ? 'active' : ''}
                onClick={() => this.setLayout(value)}
                aria-pressed={value === layout}
              >
                {value === 'heatmap' ? 'Heatmap' : 'Row'}
              </button>
            ))}
          </div>
          <button
            className="tvh-settings-btn clickable-icon"
            title="New habit"
            aria-label="Create a new habit note"
            onClick={() => this.createHabit()}
          >
            <Icon name="plus" />
          </button>
          <button
            className="tvh-settings-btn clickable-icon"
            title="Habit tracker settings"
            aria-label="Open Tracker (RememberForever) settings"
            onClick={() => this.openSettings()}
          >
            <Icon name="settings" />
          </button>
        </div>
        {habits.length === 0 && (
          <p className="tvh-empty">
            No habits found in {this.plugin.settings.habitsFolders.map(f => `"${f}/"`).join(', ')}
          </p>
        )}
        {layout === 'row' ? (
          // Every habit in one grid, so a single gesture scrolls them all and the
          // same dates line up. The same component the note blocks use.
          <HabitTable
            habits={habits}
            today={today}
            daysToShow={ROW_DAYS}
            showStreaks={this.plugin.settings.showStreaks}
            showGoals={this.plugin.settings.showGoals}
            startWeekOn={this.plugin.settings.startWeekOn}
            store={this.plugin.habitStore}
            onOpenFile={(habit, evt) => this.openHabitFile(habit.file, evt)}
            onOpenStats={habit => this.plugin.openStatsModal(habit)}
          />
        ) : (
          habits.map(habit => (
            <HabitRow
              key={habit.file.path}
              habit={habit}
              settings={this.plugin.settings}
              store={this.plugin.habitStore}
              today={today}
              gridWidth={Math.max(0, this.width - GRID_INSET)}
              onOpenStats={() => this.plugin.openStatsModal(habit)}
              onOpenFile={evt => this.openHabitFile(habit.file, evt)}
            />
          ))
        )}
      </div>,
    );
  }
}
