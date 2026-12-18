import { Keymap, MarkdownRenderChild, parseYaml } from 'obsidian';
import { createRoot } from 'react-dom/client';
import { CalendarView } from './components/CalendarView';
import { BarChart } from './components/BarChart';
import { HabitGrid } from './components/HabitGrid';
import { HabitStats } from './components/HabitStats';
import { HabitTable } from './components/HabitTable';
import { CodeblockConfig, DEFAULT_CODEBLOCK_CONFIG } from './types';
import { formatDate } from './computations';
import type HabitsPlugin from './main';

/** preact/compat's createRoot has no exported Root type. */
type Root = ReturnType<typeof createRoot>;

function parseConfig(source: string, defaults: typeof DEFAULT_CODEBLOCK_CONFIG): CodeblockConfig {
  let parsed: Partial<CodeblockConfig> = {};
  try {
    parsed = (parseYaml(source) as Partial<CodeblockConfig>) ?? {};
  } catch {
    // malformed YAML — use defaults
  }
  return {
    view: parsed.view ?? defaults.view,
    months: typeof parsed.months === 'number' && parsed.months > 0 ? parsed.months : defaults.months,
    stats: typeof parsed.stats === 'boolean' ? parsed.stats : defaults.stats,
    habits: Array.isArray(parsed.habits) ? parsed.habits.map(String) : undefined,
  };
}

/**
 * Obsidian owns the lifecycle: onunload fires when the note closes or the block
 * re-renders, which is what the old MutationObserver was approximating.
 */
class HabitsBlock extends MarkdownRenderChild {
  private root: Root | null = null;

  constructor(
    el: HTMLElement,
    private readonly plugin: HabitsPlugin,
    private readonly config: CodeblockConfig,
  ) {
    super(el);
  }

  onload(): void {
    this.root = createRoot(this.containerEl);
    this.registerEvent(this.plugin.habitStore.on('updated', () => this.draw()));
    this.draw();
  }

  onunload(): void {
    this.root?.unmount();
    this.root = null;
  }

  private draw(): void {
    if (!this.root) return;
    const { config } = this;
    // Read per draw, not captured at registration: changing the setting fires
    // 'updated', which redraws, and an already-rendered block picks the new value up.
    const { startWeekOn } = this.plugin.settings;
    const today = formatDate(new Date()); // recomputed per draw so it survives midnight
    const all = this.plugin.habitStore.getAll();
    const habits = config.habits
      ? all.filter(h => config.habits!.includes(h.file.basename))
      : all;

    if (habits.length === 0) {
      this.root.render(<p className="tvh-empty">No matching habits.</p>);
      return;
    }

    if (config.view === 'bar') {
      this.root.render(<BarChart habits={habits} months={config.months} today={today} />);
      return;
    }

    if (config.view === 'heatmap') {
      // Whole weeks, so the last column is today's week rather than a part-week.
      const days = Math.round(config.months * 30.44);
      this.root.render(
        <>
          {habits.map(habit => (
            <div key={habit.file.path} className="tvh-block-habit">
              <div className="tvh-block-title">
                <span className="tvh-dot" style={{ backgroundColor: habit.color }} />
                {habit.title}
              </div>
              <HabitGrid
                habit={habit}
                today={today}
                daysToShow={days}
                startWeekOn={startWeekOn}
                store={this.plugin.habitStore}
                block
              />
              {config.stats && (
                <div className="tvh-block-stats">
                  <HabitStats habit={habit} today={today} startWeekOn={startWeekOn} />
                </div>
              )}
            </div>
          ))}
        </>,
      );
      return;
    }

    if (config.view === 'table') {
      this.root.render(
        <HabitTable
          habits={habits}
          today={today}
          daysToShow={Math.round(config.months * 30.44)}
          showStreaks={this.plugin.settings.showStreaks}
          showGoals={this.plugin.settings.showGoals}
          startWeekOn={startWeekOn}
          store={this.plugin.habitStore}
          onOpenFile={(habit, evt) =>
            this.plugin.app.workspace.getLeaf(Keymap.isModEvent(evt)).openFile(habit.file)}
          onOpenStats={habit => this.plugin.openStatsModal(habit)}
        />,
      );
      return;
    }

    if (config.view === 'streak') {
      this.root.render(
        <>
          {habits.map(habit => (
            <div key={habit.file.path} className="tvh-streak-card">
              <div className="tvh-streak-card-title">
                <span className="tvh-dot" style={{ backgroundColor: habit.color }} />
                {habit.title}
              </div>
              <HabitStats habit={habit} today={today} startWeekOn={startWeekOn} />
            </div>
          ))}
        </>,
      );
      return;
    }

    this.root.render(
      <>
        {habits.map(habit => (
          <div key={habit.file.path} className="tvh-block-habit">
            <div className="tvh-block-title">
              <span className="tvh-dot" style={{ backgroundColor: habit.color }} />
              {habit.title}
            </div>
            <CalendarView
              habit={habit}
              months={config.months}
              startWeekOn={startWeekOn}
              store={this.plugin.habitStore}
              today={today}
            />
          </div>
        ))}
      </>,
    );
  }
}

export function registerCodeblockProcessor(plugin: HabitsPlugin): void {
  plugin.registerMarkdownCodeBlockProcessor('habits', (source, el, ctx) => {
    ctx.addChild(new HabitsBlock(el, plugin, parseConfig(source, DEFAULT_CODEBLOCK_CONFIG)));
  });
}
