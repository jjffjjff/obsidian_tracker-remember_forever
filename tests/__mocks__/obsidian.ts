// minimal mock so Jest can resolve 'obsidian'
// Pinned to 'en' so month-label assertions do not depend on the machine's locale.
export const moment = { locale: () => 'en' };
export class TFile {}
export class Events {
  on() {}
  off() {}
  trigger() {}
}
