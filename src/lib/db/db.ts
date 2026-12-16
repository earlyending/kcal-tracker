import { Dexie, type EntityTable } from 'dexie';
import type { Food, LogEntry, ProfileRecord, Recipe, SettingRecord, WeightEntry } from './types';

export const DB_NAME = 'kcal-tracker';

export class TrackerDB extends Dexie {
  profile!: EntityTable<ProfileRecord, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;
  weights!: EntityTable<WeightEntry, 'date'>;
  foods!: EntityTable<Food, 'id'>;
  recipes!: EntityTable<Recipe, 'id'>;
  log!: EntityTable<LogEntry, 'id'>;

  constructor(name = DB_NAME) {
    super(name);
    // Schema v1. NEVER edit this block once released: add .version(2) with an upgrade instead.
    this.version(1).stores({
      profile: 'id',
      settings: 'key',
      weights: 'date',
      foods: 'id, barcode, name, *aliases, lastUsedAt, source',
      recipes: 'id, name',
      log: 'id, date',
    });
  }
}

export const db = new TrackerDB();
