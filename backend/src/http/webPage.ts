import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';

/** Paths that belong to the server, so the web page never answers them. */
const SERVER_PATHS = /^\/(api|mcp|oauth|\.well-known|health)(\/|$)/i;

/**
 * Serves the built single-page app. A page load of any other address gets `index.html`, so the
 * app's own routes survive a reload. Without a build, requests pass through.
 */
export function serveWebPage(webRoot: string): RequestHandler {
  const root = resolve(webRoot);
  const index = join(root, 'index.html');
  const serveFile = express.static(root);

  return function webPage(request: Request, response: Response, next: NextFunction): void {
    const isRead = request.method === 'GET' || request.method === 'HEAD';
    if (!isRead || SERVER_PATHS.test(request.path)) {
      next();
      return;
    }

    // Another page must not be able to show this one inside itself and trick the user into a click,
    // such as on the button that lets an agent connect.
    response.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    response.setHeader('X-Frame-Options', 'DENY');

    void serveFile(request, response, () => {
      // Only page loads ask for HTML; a missing script or image stays missing.
      const isPageLoad = request.headers.accept?.includes('text/html');
      if (isPageLoad && existsSync(index)) response.sendFile('index.html', { root });
      else next();
    });
  };
}
