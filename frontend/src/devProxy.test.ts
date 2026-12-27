// @vitest-environment node
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import viteConfig from '../vite.config';

let backend: Server;
let devServer: ViteDevServer;

const addressOf = (server: Server) => `localhost:${(server.address() as AddressInfo).port}`;

beforeAll(async () => {
  // Stands in for the backend, and answers with the `Host` it was called by.
  backend = createServer((request, response) => response.end(request.headers.host));
  await new Promise<void>((resolve) => backend.listen(0, 'localhost', resolve));
  vi.stubEnv('BACKEND_URL', `http://${addressOf(backend)}`);

  const { server } = viteConfig({ command: 'serve', mode: 'test' });
  devServer = await createViteServer({
    configFile: false,
    logLevel: 'silent',
    server: { host: 'localhost', port: 0, ws: false, watch: null, proxy: server?.proxy ?? {} },
  });
  await devServer.listen();
});

afterAll(async () => {
  await devServer.close();
  backend.close();
  vi.unstubAllEnvs();
});

// The backend refuses a request whose `Origin` differs from its `Host`, as the browser's login
// through the dev server would if the proxy rewrote the latter.
it.each(['/api/health', '/mcp', '/oauth/token', '/.well-known/oauth-protected-resource/mcp'])(
  'keeps the Host header when proxying %s',
  async (path) => {
    const address = addressOf(devServer.httpServer as Server);

    const response = await fetch(`http://${address}${path}`);

    expect(await response.text()).toBe(address);
  },
);
