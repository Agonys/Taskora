import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

/** The description of the web page's API, from the controllers and their schemas. */
export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle('Taskora').addCookieAuth('taskora_session').build();
  const document = SwaggerModule.createDocument(app, config);
  // Only the web page's API; the server answers other paths that aren't part of it.
  const paths = Object.entries(document.paths).filter(([path]) => path.startsWith('/api/'));

  return { ...document, paths: Object.fromEntries(paths) };
}
