/** How the container starts: upgrade the database, run the app, keep daily backups. */
import { accessSync, constants } from 'node:fs';
import { loadConfig } from './common/config.js';
import { keepDailyBackups, upgradeDatabase } from './database/backup.service.js';

const { databasePath } = loadConfig();
const backupFolder = process.env['BACKUP_DIR'];
if (!backupFolder) throw new Error('Set BACKUP_DIR to the folder for backups.');
// Better not to start than to run for weeks without backups.
accessSync(backupFolder, constants.W_OK);

upgradeDatabase(databasePath, backupFolder);
await import('./main.js');
keepDailyBackups(databasePath, backupFolder);
