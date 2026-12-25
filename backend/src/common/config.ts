export interface Config {
  databasePath: string;
  host: string;
  port: number;
}

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3000;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databasePath = env['DATABASE_PATH'];

  // No default: a guessed path could silently open an empty database, or the one in daily use.
  if (!databasePath) throw new Error('Set DATABASE_PATH, for example in backend/.env.');

  return {
    databasePath,
    host: env['HOST'] || DEFAULT_HOST,
    port: parsePort(env['PORT']),
  };
}

function parsePort(value: string | undefined): number {
  if (!value) return DEFAULT_PORT;

  const port = Number(value);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a whole number from 0 to 65535, not "${value}".`);
  }

  return port;
}
