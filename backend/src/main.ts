import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { loadConfig } from './common/config.js';

const config = loadConfig();
const app = await NestFactory.create(AppModule.register(config));

// Closes the database on SIGTERM and SIGINT.
app.enableShutdownHooks();
await app.listen(config.port, config.host);
