import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const PHP_ENDPOINT = 'https://php.feuerwehr-donaustauf.de/beitritt.php';

const validPayload = {
  membershipType: 'foerdernd',
  lastName: 'Mustermann',
  firstName: 'Max',
  email: 'max@example.de',
};

describe('POST /api/beitritt', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      BEITRITT_PHP_ENDPOINT: PHP_ENDPOINT,
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('proxies a successful PHP response (200)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ success: true, message: 'OK' }), { status: 200 }));

    const request = new Request('http://localhost/api/beitritt/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      PHP_ENDPOINT,
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  it('proxies a PHP error response (422)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ success: false, message: 'Validation failed' }), { status: 422 }));

    const request = new Request('http://localhost/api/beitritt/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(422);
    expect(json.success).toBe(false);
  });

  it('returns 502 when PHP server is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const request = new Request('http://localhost/api/beitritt/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(502);
    expect(json.error).toContain('nicht erreichbar');
  });

  it('returns 503 when BEITRITT_PHP_ENDPOINT is not set', async () => {
    delete process.env.BEITRITT_PHP_ENDPOINT;

    const request = new Request('http://localhost/api/beitritt/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(503);
    expect(json.error).toContain('nicht verfügbar');
  });

  it('returns 413 when Content-Length header exceeds the limit', async () => {
    const request = new Request('http://localhost/api/beitritt/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'content-length': String(1_500_001),
      },
      body: JSON.stringify(validPayload),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(413);
    expect(json.success).toBe(false);
  });

  it('returns 400 for invalid JSON body', async () => {
    const request = new Request('http://localhost/api/beitritt/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'not-valid-json{{{',
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
  });
});
