import { loadConfig } from '../common/config.js';
import { openDatabase } from './database.js';
import { migrateDatabase } from './migrate.js';

const { databasePath } = loadConfig();
const database = openDatabase(databasePath);

migrateDatabase(database);
database.$client.close();

console.log(`Migrated ${databasePath}`);
