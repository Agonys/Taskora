/** Creates `backend/.env` from the example, unless it exists. Part of `pnpm setup-branch`. */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const file = 'backend/.env';
const emptyPassword = /^DEFAULT_USER_PASSWORD=$/m;

if (!existsSync(file)) {
  const example = readFileSync(`${file}.example`, 'utf8');
  if (!emptyPassword.test(example)) {
    throw new Error(`${file}.example has no empty DEFAULT_USER_PASSWORD= line to fill in.`);
  }

  // The backend doesn't start on a new database without a password for its first user.
  const password = randomBytes(12).toString('base64url');
  writeFileSync(file, example.replace(emptyPassword, `DEFAULT_USER_PASSWORD=${password}`), {
    flag: 'wx',
  });
  console.log(`Created ${file}. Log in as admin with the DEFAULT_USER_PASSWORD written there.`);
}
