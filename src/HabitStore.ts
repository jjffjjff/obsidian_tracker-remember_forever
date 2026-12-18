import { App, Events, TFile } from 'obsidian';
import { HabitData, HabitsSettings } from './types';
import { normalizeDate, normalizeEntries, normalizeFolders } from './computations';
import type HabitsPlugin from './main';

/** 'Habits/read.md' -> 'read'. The rename event hands us a path, not a file. */
function basenameOf(path: string): string {
  return path.split('/').pop()!.replace(/\.md$/, '');
}

export class HabitStore extends Events {
  private readonly plugin: HabitsPlugin;
  private readonly app: App;
  private settings: HabitsSettings;
  /** Normalized copy of the folders we scan, so isHabitFile does no work per file. */
  private folders: string[];
  private readonly cache = new Map<string, HabitData>();

  constructor(plugin: HabitsPlugin, settings: HabitsSettings) {
    super();
    this.plugin = plugin;
    this.app = plugin.app;
    this.settings = settings;
    this.folders = normalizeFolders(settings.habitsFolders);
  }

  /** Rescans unconditionally: one getMarkdownFiles() pass, behind a debounced save. */
  async updateSettings(settings: HabitsSettings): Promise<void> {
    this.settings = settings;
    this.folders = normalizeFolders(settings.habitsFolders);
    this.loadAll();
    this.trigger('updated');
  }

  async load(): Promise<void> {
    this.loadAll();

    const { metadataCache, vault } = this.app;

    // On a cold start the metadata cache is still empty here, so loadAll() sees
    // no frontmatter and every habit renders with zero entries. 'resolved' fires
    // once the initial scan settles; rescan then and drop the listener, since
    // 'changed' below keeps individual files fresh from that point on.
    const onResolved = () => {
      metadataCache.off('resolved', onResolved);
      this.loadAll();
      this.trigger('updated');
    };
    metadataCache.on('resolved', onResolved);
    this.plugin.register(() => metadataCache.off('resolved', onResolved));

    this.plugin.registerEvent(
      metadataCache.on('changed', (file) => {
        if (this.isHabitFile(file)) {
          this.cache.set(file.path, this.parseHabitData(file));
          this.trigger('updated');
        }
      }),
    );

    this.plugin.registerEvent(
      vault.on('create', (file) => {
        if (file instanceof TFile && this.isHabitFile(file)) {
          this.cache.set(file.path, this.parseHabitData(file));
          this.trigger('updated');
        }
      }),
    );

    this.plugin.registerEvent(
      vault.on('delete', (file) => {
        if (this.cache.delete(file.path)) this.trigger('updated');
      }),
    );

    this.plugin.registerEvent(
      vault.on('rename', (file, oldPath) => {
        const wasTracked = this.cache.delete(oldPath);
        const isTracked = file instanceof TFile && this.isHabitFile(file);
        if (isTracked) this.cache.set(file.path, this.parseHabitData(file as TFile));
        if (!wasTracked && !isTracked) return;

        // Carry the position across the rename, or the habit silently drops to
        // the bottom of the list the moment it is renamed.
        const oldName = basenameOf(oldPath);
        const at = this.settings.habitOrder.indexOf(oldName);
        if (at !== -1 && isTracked) {
          this.settings.habitOrder[at] = file.basename;
          void this.plugin.saveSettings(); // triggers 'updated' via updateSettings
          return;
        }
        this.trigger('updated');
      }),
    );
  }

  /**
   * Settings order first, then alphabetical for whatever is not listed, so a new
   * habit lands at the bottom instead of somewhere arbitrary.
   *
   * MAX_SAFE_INTEGER rather than Infinity for the unlisted: Infinity - Infinity
   * is NaN, and a comparator returning NaN scrambles the list silently.
   */
  getAll(): HabitData[] {
    const rank = new Map(this.settings.habitOrder.map((name, i) => [name, i]));
    const rankOf = (h: HabitData) =>
      rank.get(h.file.basename) ?? Number.MAX_SAFE_INTEGER;
    return Array.from(this.cache.values()).sort(
      (a, b) => rankOf(a) - rankOf(b) || a.title.localeCompare(b.title),
    );
  }

  getOne(filePath: string): HabitData | undefined {
    return this.cache.get(filePath);
  }

  /**
   * Add or remove `date` in the file's own entries list.
   *
   * Everything is read and written inside processFrontMatter: the cache can be
   * stale or empty (external edit, habit-tracker-21 writing the same file,
   * folder just reconfigured) and using it as the source of truth wipes entries.
   * Values we cannot parse are carried over untouched rather than dropped.
   */
  async toggle(file: TFile, date: string): Promise<void> {
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      const raw: unknown[] = Array.isArray(fm.entries) ? [...fm.entries] : [];
      const idx = raw.findIndex(v => normalizeDate(v) === date);

      if (idx >= 0) {
        raw.splice(idx, 1);
        fm.entries = raw;
        return;
      }

      raw.push(date);
      raw.sort((a, b) => {
        const sa = normalizeDate(a) ?? String(a);
        const sb = normalizeDate(b) ?? String(b);
        return sa.localeCompare(sb);
      });
      fm.entries = raw;
    });
  }

  private isHabitFile(file: TFile): boolean {
    if (file.extension !== 'md') return false;
    const parent = file.parent?.path ?? '';
    return this.folders.some(folder =>
      folder === ''
        ? parent === '' || parent === '/'
        : parent === folder || parent.startsWith(`${folder}/`),
    );
  }

  private parseHabitData(file: TFile): HabitData {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
    return {
      file,
      title: typeof fm.title === 'string' ? fm.title : file.basename,
      color: typeof fm.color === 'string' ? fm.color : 'var(--interactive-accent)',
      maxGap: typeof fm.maxGap === 'number' ? fm.maxGap : 0,
      goal: typeof fm.goal === 'number' && fm.goal > 0 ? fm.goal : 1,
      goalPeriod: ['day', 'week', 'month'].includes(fm.goalPeriod) ? fm.goalPeriod : 'day',
      entries: normalizeEntries(fm.entries),
    };
  }

  private loadAll(): void {
    this.cache.clear();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (this.isHabitFile(file)) this.cache.set(file.path, this.parseHabitData(file));
    }
  }
}
