import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('listens on localhost unless told otherwise', () => {
    expect(loadConfig({ DATABASE_PATH: 'a.db' })).toEqual({
      databasePath: 'a.db',
      host: '127.0.0.1',
      port: 3000,
      webRoot: expect.stringMatching(/frontend\/build$/) as string,
      allowImport: false,
      defaultUser: { name: 'admin', password: undefined },
    });
  });

  it.each([
    ['true', true],
    ['false', false],
    ['1', false],
    ['', false],
  ])('reads ALLOW_IMPORT="%s" as %s', (value, expected) => {
    expect(loadConfig({ DATABASE_PATH: 'a.db', ALLOW_IMPORT: value }).allowImport).toBe(expected);
  });

  it('refuses to guess the database path', () => {
    expect(() => loadConfig({})).toThrow('DATABASE_PATH');
  });

  it.each(['abc', '-1', '1.5', '70000'])('refuses the port "%s"', (port) => {
    expect(() => loadConfig({ DATABASE_PATH: 'a.db', PORT: port })).toThrow('PORT');
  });
});
