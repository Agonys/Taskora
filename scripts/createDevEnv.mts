/** Creates `backend/.env` from the example, unless it exists. Part of `pnpm setup-branch`. */
import { constants, copyFileSync, existsSync } from 'node:fs';

const file = 'backend/.env';

if (!existsSync(file)) {
  copyFileSync(`${file}.example`, file, constants.COPYFILE_EXCL);
  console.log(`Created ${file}.`);
}
