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
import type { FinAccount, FinBalance, FinImport, FinRate, FinTx } from '../finance/types';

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
  finAccounts!: EntityTable<FinAccount, 'id'>;
  finTx!: EntityTable<FinTx, 'id'>;
  finBalances!: EntityTable<FinBalance, 'id'>;
  finRates!: EntityTable<FinRate, 'id'>;
  finImports!: EntityTable<FinImport, 'id'>;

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
    // Schema v5 (phase 9, «Деньги»): only adds tables, existing data is untouched.
    // NEVER edit once released either.
    this.version(5).stores({
      finAccounts: 'id',
      finTx: 'id, date, [account+date], importId',
      finBalances: 'id, date, account',
      finRates: 'id, [currency+date]',
      finImports: 'id, importedAt',
    });
  }
}

export const db = new TrackerDB();
