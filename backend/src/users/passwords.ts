import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// scrypt is slow and memory-hard on purpose, because passwords can be guessed. The parameters are
// stored in the hash, so they can be raised later without breaking old passwords.
const COST = 2 ** 15;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 3;
const KEY_LENGTH = 64;

interface Parameters {
  cost: number;
  blockSize: number;
  parallelization: number;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const parameters = { cost: COST, blockSize: BLOCK_SIZE, parallelization: PARALLELIZATION };
  const key = await deriveKey(password, salt, parameters);

  return [
    'scrypt',
    COST,
    BLOCK_SIZE,
    PARALLELIZATION,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [, cost, blockSize, parallelization, salt = '', key = ''] = hash.split('$');
  const parameters = {
    cost: Number(cost),
    blockSize: Number(blockSize),
    parallelization: Number(parallelization),
  };
  const expected = Buffer.from(key, 'base64');
  const actual = await deriveKey(password, Buffer.from(salt, 'base64'), parameters);

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function deriveKey(password: string, salt: Buffer, parameters: Parameters): Promise<Buffer> {
  // The default memory limit is just too low for this cost.
  const options = { ...parameters, maxmem: 256 * parameters.cost * parameters.blockSize };

  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}
