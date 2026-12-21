import { afterEach, describe, expect, it, vi } from 'vitest';
import { CloudflareAiError, askCloudflare, isCloudflareConfigured } from './cloudflare';

const file = { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) };
const opts = { system: 'sys', instruction: 'read it', file };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('askCloudflare', () => {
  it('is configured only with both the account ID and the token', () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acc');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', '');
    expect(isCloudflareConfigured()).toBe(false);
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'tok');
    expect(isCloudflareConfigured()).toBe(true);
  });

  it('refuses to run without credentials', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', '');
    await expect(askCloudflare(opts)).rejects.toMatchObject({ kind: 'not_configured' });
  });

  it('refuses a PDF', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acc');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'tok');
    await expect(askCloudflare({ ...opts, file: { mime: 'application/pdf', bytes: new Uint8Array([1]) } })).rejects.toMatchObject({
      kind: 'unsupported',
    });
  });

  it('sends the token in a header and the image inline, and returns the text', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acc123');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'secret-token');
    vi.stubEnv('CLOUDFLARE_VISION_MODEL', '');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'a detailed description' } }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const text = await askCloudflare(opts);
    expect(text).toBe('a detailed description');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/accounts/acc123/ai/v1/chat/completions');
    expect(url).not.toContain('secret-token');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer secret-token');
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe('@cf/google/gemma-4-26b-a4b-it');
    expect(body.messages[1].content[1].image_url.url.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('reports an error number without leaking the response body', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acc');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'tok');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret details', { status: 429 })));
    const error = (await askCloudflare(opts).catch((e) => e)) as CloudflareAiError;
    expect(error.status).toBe(429);
    expect(error.message).toContain('429');
    expect(error.message).not.toContain('secret');
  });
});
