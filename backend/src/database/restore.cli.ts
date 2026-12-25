import { readdirSync } from 'node:fs';
import { loadConfig } from '../common/config.js';
import { restoreBackup } from './restore.js';

const { databasePath } = loadConfig();
const backupFolder = process.env['BACKUP_DIR'];
if (!backupFolder) throw new Error('Set BACKUP_DIR to the folder of the backups.');

const name = process.argv[2];
if (!name) {
  const backups = readdirSync(backupFolder).filter((file) => file.endsWith('.db'));
  console.log(`Name the backup to restore, one of:\n${backups.sort().join('\n')}`);
  process.exit(1);
}

const saved = restoreBackup(databasePath, backupFolder, name);

console.log(`Restored ${name}.`);
if (saved) console.log(`The database it replaced is saved as ${saved}.`);
