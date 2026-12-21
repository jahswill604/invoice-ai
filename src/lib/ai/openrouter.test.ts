import { afterEach, describe, expect, it, vi } from 'vitest';
import { askOpenRouter } from './openrouter';

const opts = { system: 's', instruction: 'i', file: { mime: 'image/png', bytes: new Uint8Array([1]) } };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('askOpenRouter', () => {
  it('sends a backup model and returns the text', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test');
    vi.stubEnv('OPENROUTER_MODEL', '');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] })),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(askOpenRouter(opts)).resolves.toBe('ok');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).models).toHaveLength(2);
  });

  it('refuses a PDF', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test');
    const pdf = { ...opts, file: { mime: 'application/pdf', bytes: new Uint8Array([1]) } };
    await expect(askOpenRouter(pdf)).rejects.toMatchObject({ kind: 'unsupported' });
  });

  it('reports a 429 returned inside a 200 answer', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 429 } }))));
    await expect(askOpenRouter(opts)).rejects.toMatchObject({ status: 429 });
  });
});
