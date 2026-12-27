/**
 * `node resetPassword.cli.js` sets a new password when the old one is forgotten. Running it takes
 * access to the machine, which is the only proof of who is asking. The server may keep running.
 */
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { loadConfig } from '../common/config.js';
import { DomainError } from '../common/errors.js';
import { openDatabase } from '../database/database.module.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

/** Asks twice on the terminal, showing nothing of what is typed. */
async function askNewPassword(): Promise<string> {
  const hidden = new Writable({
    write: (_chunk, _encoding, done) => {
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output: hidden, terminal: true });
  terminal.on('SIGINT', () => process.exit(130));

  const ask = async (question: string) => {
    process.stdout.write(question);
    const answer = await terminal.question('');
    process.stdout.write('\n');
    return answer;
  };
  const password = await ask('New password: ');
  const repeated = await ask('New password again: ');
  terminal.close();

  if (password !== repeated) throw new DomainError('invalid', 'The passwords differ.');
  return password;
}

async function resetPassword(): Promise<void> {
  const { databasePath, defaultUserName } = loadConfig();
  // Opening a missing database would create an empty one.
  if (!existsSync(databasePath)) throw new DomainError('not_found', `No database: ${databasePath}`);
  // Typed only, so that it lands in no shell history or script.
  if (!process.stdin.isTTY) throw new DomainError('invalid', 'Run this in a terminal.');

  const database = openDatabase(databasePath);
  const users = new UsersService(database, defaultUserName);
  // Before asking, not after.
  if (users.getSetupState().needed) {
    throw new DomainError('conflict', 'There is no user yet: open the web page to create one.');
  }

  const { name } = await new AuthService(database, users).resetPassword(await askNewPassword());
  database.$client.close();
  console.log(`Changed the password of ${name} and logged out all browsers.`);
}

try {
  await resetPassword();
} catch (error) {
  // Ctrl+D at a question.
  if (error instanceof Error && error.name === 'AbortError') process.exit(130);
  if (!(error instanceof DomainError)) throw error;

  console.error(`${error.message} Nothing was changed.`);
  process.exit(1);
}
