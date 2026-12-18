import { App, PluginSettingTab, Setting, Notice, debounce } from 'obsidian';
import { normalizeFolders } from './computations';
import type HabitsPlugin from './main';

export class SettingsTab extends PluginSettingTab {
  private readonly plugin: HabitsPlugin;

  constructor(app: App, plugin: HabitsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass('tvh-settings');

    // Debounced: every keystroke would otherwise rescan the whole vault.
    const saveFolders = debounce(async (value: string) => {
      this.plugin.settings.habitsFolders = normalizeFolders(value.split('\n'));
      await this.plugin.saveSettings();
    }, 600, true);

    const general = this.group(containerEl, 'General');

    new Setting(general)
      .setName('Habits folders')
      .setDesc('One folder per line. Subfolders of each are included. Blank falls back to Habits.')
      .addTextArea(area => {
        area.inputEl.rows = 3;
        area
          .setPlaceholder('Habits/')
          .setValue(this.plugin.settings.habitsFolders.join('\n'))
          .onChange(value => saveFolders(value));
      });

    // No layout control here: the sidebar's own segmented switch writes the same
    // setting, and it is only visible when the sidebar is open anyway.

    new Setting(general)
      .setName('Start week on')
      .addDropdown(drop =>
        drop
          .addOption('Mon', 'Monday')
          .addOption('Sun', 'Sunday')
          .setValue(this.plugin.settings.startWeekOn)
          .onChange(async (value: string) => {
            this.plugin.settings.startWeekOn = value as 'Mon' | 'Sun';
            await this.plugin.saveSettings();
          }),
      );

    // Not 'Sidebar': these two ride along with the habit name wherever it is
    // drawn, which is the sidebar and every table block.
    const labels = this.group(
      containerEl,
      'Habit labels',
      'Shown beside habit names in the sidebar and in table blocks.',
    );

    new Setting(labels)
      .setName('Show streaks')
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.showStreaks)
          .onChange(async (value) => {
            this.plugin.settings.showStreaks = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(labels)
      .setName('Show goals')
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.showGoals)
          .onChange(async (value) => {
            this.plugin.settings.showGoals = value;
            await this.plugin.saveSettings();
          }),
      );

    // Appended to the first panel, wherever this runs: it acts on the habits the
    // folders above define, so it belongs with them rather than after the list.
    new Setting(general)
      .setName('Create dashboard note')
      .setDesc('One note covering every habit: a log table, a year heatmap with its stats, then monthly volume')
      .addButton(btn =>
        btn
          .setButtonText('Create')
          .setCta()
          .onClick(() => this.createDashboardNote()),
      );

    this.displayHabitOrder(containerEl);
  }

  /**
   * Obsidian's own section markup: a heading, then one panel whose rows are
   * divided by hairlines. Every section goes through here, so no single heading
   * ends up as the one bold thing in the tab.
   */
  private group(containerEl: HTMLElement, name: string, desc?: string): HTMLElement {
    const group = containerEl.createDiv({ cls: 'setting-group' });
    const heading = new Setting(group).setName(name).setHeading();
    if (desc) heading.setDesc(desc);
    return group.createDiv({ cls: 'setting-items' });
  }

  /**
   * A row per habit with move buttons, rather than a list of names to type. The
   * rows come from the store, so a name that matches no habit cannot be entered
   * in the first place, and a rename shows up here as itself.
   */
  private displayHabitOrder(containerEl: HTMLElement): void {
    const list = this.group(
      containerEl,
      'Habit order',
      'Applies to the sidebar and every habits block. New habits start at the bottom.',
    );
    this.renderOrderRows(list);
  }

  /** Fills the panel from the store, which sorts by the order just saved. */
  private renderOrderRows(list: HTMLElement): void {
    list.empty();

    const habits = this.plugin.habitStore.getAll();
    if (habits.length === 0) {
      new Setting(list).setDesc('No habits found yet.');
      return;
    }

    // The order in force, which is what the arrows rearrange. Materialized in
    // full so the first move writes a complete list rather than a pair.
    const order = habits.map(h => h.file.basename);

    habits.forEach((habit, i) => {
      new Setting(list)
        .then(setting => {
          setting.nameEl.addClass('tvh-order-name');
          const dot = createSpan({ cls: 'tvh-dot' });
          dot.style.backgroundColor = habit.color;
          // The title goes in its own span rather than as a bare text node: a
          // text node in a flex row cannot be ellipsised, so a long habit name
          // would run under the arrows on a narrow panel.
          setting.nameEl.append(dot, createSpan({ cls: 'tvh-order-title', text: habit.title }));
        })
        .addExtraButton(b => b
          .setIcon('arrow-up')
          .setTooltip('Move up')
          .setDisabled(i === 0)
          .onClick(() => this.moveHabit(list, order, i, -1)))
        .addExtraButton(b => b
          .setIcon('arrow-down')
          .setTooltip('Move down')
          .setDisabled(i === habits.length - 1)
          .onClick(() => this.moveHabit(list, order, i, 1)));
    });
  }

  /**
   * Swaps two entries, saves, and redraws the panel alone. Rebuilding the whole
   * tab would work too, but it scrolls back to the top on every tap, which on a
   * phone puts the list off screen after the first move.
   */
  private async moveHabit(list: HTMLElement, order: string[], from: number, delta: number): Promise<void> {
    const to = from + delta;
    if (to < 0 || to >= order.length) return;

    const next = [...order];
    [next[from], next[to]] = [next[to], next[from]];
    this.plugin.settings.habitOrder = next;
    await this.plugin.saveSettings();
    this.renderOrderRows(list);
  }

  /**
   * Never overwrites. A note called 'Habits dashboard' may well belong to another
   * plugin, and an existing file is matched case-insensitively because macOS
   * treats 'Habits dashboard.md' and 'Habits Dashboard.md' as one file, so this
   * takes the next free name instead of offering to delete anyone's note.
   */
  private async createDashboardNote(): Promise<void> {
    // One pass over the vault, built before the loop: scanning inside it rescanned
    // every file for each name collision.
    const taken = new Set(this.app.vault.getFiles().map(f => f.path.toLowerCase()));

    let path = 'Habits Dashboard.md';
    for (let i = 2; taken.has(path.toLowerCase()); i++) path = `Habits Dashboard ${i}.md`;

    // No habit names anywhere: every block covers whatever is in the folders, so
    // the note stays correct when habits are added or removed.
    const content = `## Log

\`\`\`habits
view: table
months: 6
\`\`\`

## Habit by habit

\`\`\`habits
view: heatmap
months: 12
stats: true
\`\`\`

## Monthly volume

\`\`\`habits
view: bar
months: 12
\`\`\`
`;

    await this.app.vault.create(path, content);
    new Notice(`Created ${path}`);
    await this.app.workspace.openLinkText(path, '', true);
  }

}
