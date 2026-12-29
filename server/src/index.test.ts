import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import app from './index.js';

describe('server HTTP lifecycle', () => {
  it('serves /api/health with status ok and enforces auth on /api/v2', async () => {
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = server.address() as AddressInfo;
      const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
      expect(healthRes.status).toBe(200);
      const healthBody = (await healthRes.json()) as { status: string; timestamp: string };
      expect(healthBody.status).toBe('ok');
      expect(typeof healthBody.timestamp).toBe('string');

      const protectedRes = await fetch(`http://127.0.0.1:${port}/api/v2/applications`);
      expect(protectedRes.status).toBe(401);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
