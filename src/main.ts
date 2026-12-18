import { Plugin } from 'obsidian';
import { DEFAULT_SETTINGS, HabitsSettings, HabitData } from './types';
import { HabitStore } from './HabitStore';
import { SettingsTab } from './SettingsTab';
import { SidebarView, SIDEBAR_VIEW_TYPE } from './SidebarView';
import { StatsModal } from './StatsModal';
import { registerCodeblockProcessor } from './CodeblockRenderer';

export default class HabitsPlugin extends Plugin {
  settings: HabitsSettings = { ...DEFAULT_SETTINGS };
  habitStore!: HabitStore;

  async onload() {
    await this.loadSettings();
    this.habitStore = new HabitStore(this, this.settings);
    await this.habitStore.load();

    this.addSettingTab(new SettingsTab(this.app, this));

    this.registerView(SIDEBAR_VIEW_TYPE, (leaf) => new SidebarView(leaf, this));

    this.addRibbonIcon('calendar-check', 'Habit sidebar', () => {
      this.activateSidebarView();
    });

    this.addCommand({
      id: 'open-sidebar',
      name: 'Open habit sidebar',
      callback: () => this.activateSidebarView(),
    });

    registerCodeblockProcessor(this);
  }

  openStatsModal(habit: HabitData): void {
    new StatsModal(this.app, habit, this.settings, this.habitStore).open();
  }

  async activateSidebarView(): Promise<void> {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(SIDEBAR_VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(false);
      await leaf.setViewState({ type: SIDEBAR_VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  async loadSettings() {
    const saved = (await this.loadData()) ?? {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  async saveSettings() {
    await this.saveData(this.settings);
    // Reloads the cache if the folder moved, and re-renders every mounted surface.
    await this.habitStore.updateSettings(this.settings);
  }
}
