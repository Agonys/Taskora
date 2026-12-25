/** `node openapi.cli.js <file>` writes the OpenAPI document. It needs no database or `.env`. */
import { writeFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { createOpenApiDocument } from './openapi.js';

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: node openapi.cli.js <file>');

Logger.overrideLogger(['error']);
// The app is created but not started, so no user is made and nothing listens.
const app = await NestFactory.create(
  AppModule.register({
    databasePath: ':memory:',
    host: '127.0.0.1',
    port: 0,
    webRoot: '',
    allowImport: false,
    defaultUser: { name: 'admin', password: undefined },
  }),
);
writeFileSync(file, `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`);
await app.close();
