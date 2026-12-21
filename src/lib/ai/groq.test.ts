import { afterEach, describe, expect, it, vi } from 'vitest';
import { askGroq } from './groq';

const args = { system: 'sys', instruction: 'do it', file: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) } };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubOk() {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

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

  it('sends the image to the current Qwen vision model with thinking off and JSON mode', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    vi.stubEnv('GROQ_MODEL', '');
    const fetchMock = stubOk();
    expect(await askGroq(args)).toBe('{"ok":true}');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('api.groq.com');
    expect(init.headers.authorization).toBe('Bearer test-key');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('qwen/qwen3.8-27b');
    expect(body.reasoning_effort).toBe('none');
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[1].content[1].image_url.url.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('does not send Qwen-only options to another model', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    vi.stubEnv('GROQ_MODEL', 'some/other-vision-model');
    const fetchMock = stubOk();
    await askGroq(args);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.model).toBe('some/other-vision-model');
    expect(body.reasoning_effort).toBeUndefined();
    expect(body.response_format).toBeUndefined();
  });

  it('reports http errors without echoing the response body', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret details', { status: 429 })));
    const error = await askGroq(args).catch((e) => e);
    expect(error).toMatchObject({ kind: 'request', status: 429 });
    expect(String(error.message)).not.toContain('secret details');
  });
});
