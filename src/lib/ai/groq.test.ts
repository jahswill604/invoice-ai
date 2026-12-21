import { afterEach, describe, expect, it, vi } from 'vitest';
import { askGroq } from './groq';

const args = { system: 'sys', instruction: 'do it', file: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) } };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('askGroq', () => {
  it('refuses to run without a key', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    await expect(askGroq(args)).rejects.toMatchObject({ kind: 'not_configured' });
  });

  it('refuses PDFs with a clear message', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    await expect(askGroq({ ...args, file: { mime: 'application/pdf', bytes: new Uint8Array([1]) } })).rejects.toMatchObject({
      kind: 'unsupported',
    });
  });

  it('sends the image and returns the answer text', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await askGroq(args)).toBe('{"ok":true}');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('api.groq.com');
    expect(init.headers.authorization).toBe('Bearer test-key');
    const body = JSON.parse(init.body);
    expect(body.messages[1].content[1].image_url.url.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('reports http errors without echoing the response body', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret details', { status: 429 })));
    const error = await askGroq(args).catch((e) => e);
    expect(error).toMatchObject({ kind: 'request', status: 429 });
    expect(String(error.message)).not.toContain('secret details');
  });
});
