import { Dexie, type EntityTable } from 'dexie';
import type {
  ActivityRecord,
  Food,
  LogEntry,
  MealSet,
  ProfileRecord,
  Recipe,
  SettingRecord,
  WaterEntry,
  WeightEntry,
} from './types';

export const DB_NAME = 'kcal-tracker';

export class TrackerDB extends Dexie {
  profile!: EntityTable<ProfileRecord, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;
  weights!: EntityTable<WeightEntry, 'date'>;
  foods!: EntityTable<Food, 'id'>;
  recipes!: EntityTable<Recipe, 'id'>;
  log!: EntityTable<LogEntry, 'id'>;
  sets!: EntityTable<MealSet, 'id'>;
  water!: EntityTable<WaterEntry, 'id'>;
  activity!: EntityTable<ActivityRecord, 'date'>;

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
    // Schema v2 (phase 5, «Наборы»): only adds a table, existing data is untouched.
    // NEVER edit once released either.
    this.version(2).stores({
      sets: 'id, name, lastUsedAt',
    });
    // Schema v3 (phase 7, water): only adds a table, existing data is untouched.
    // NEVER edit once released either.
    this.version(3).stores({
      water: 'id, date',
    });
    // Schema v4 (phase 8, Apple Watch activity): only adds a table, existing data is untouched.
    // NEVER edit once released either.
    this.version(4).stores({
      activity: 'date',
    });
  }
}

export const db = new TrackerDB();
