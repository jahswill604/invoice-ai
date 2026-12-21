import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiError, askGemini } from './gemini';

const file = { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) };
const opts = { system: 'sys', instruction: 'read it', file };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('askGemini', () => {
  it('refuses to run without a key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    await expect(askGemini(opts)).rejects.toMatchObject({ kind: 'not_configured' });
  });

  it('sends the key in a header, the file inline, and joins the text parts', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubEnv('GEMINI_MODEL', '');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text: '{"a":1}' }] } }] }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const text = await askGemini(opts);
    expect(text).toBe('{"a":1}');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('gemini-3.8-flash:generateContent');
    expect(url).not.toContain('test-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(init.body as string);
    expect(body.contents[0].parts[0].inlineData.mimeType).toBe('image/png');
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });

  it('can use another model and plain prose for one call', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubEnv('GEMINI_MODEL', '');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'a long description' }] } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const text = await askGemini({ ...opts, model: 'gemini-3.5-flash-lite', json: false });
    expect(text).toBe('a long description');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('gemini-3.5-flash-lite:generateContent');
    const body = JSON.parse(init.body as string);
    expect(body.generationConfig.responseMimeType).toBeUndefined();
  });

  it('accepts a PDF', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }))),
    );
    await expect(askGemini({ ...opts, file: { mime: 'application/pdf', bytes: new Uint8Array([1]) } })).resolves.toBe('ok');
  });

  it('reports an error number without leaking the response body', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret details', { status: 429 })));
    const error = (await askGemini(opts).catch((e) => e)) as GeminiError;
    expect(error.status).toBe(429);
    expect(error.message).toContain('429');
    expect(error.message).not.toContain('secret');
  });
});
