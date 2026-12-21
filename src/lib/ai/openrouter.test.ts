import { afterEach, describe, expect, it, vi } from 'vitest';
import { askOpenRouter } from './openrouter';

const opts = { system: 's', instruction: 'i', file: { mime: 'image/png', bytes: new Uint8Array([1]) } };

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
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

  it('reports a 429 returned inside a 200 answer without retrying', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 429 } })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askOpenRouter(opts)).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once on a 503 and then returns the text', async () => {
    vi.useFakeTimers();
    vi.stubEnv('OPENROUTER_API_KEY', 'test');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => new Response('{}', { status: 503 }))
      .mockImplementationOnce(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const result = expect(askOpenRouter(opts)).resolves.toBe('ok');
    await vi.advanceTimersByTimeAsync(2000);
    await result;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up after a second 503', async () => {
    vi.useFakeTimers();
    vi.stubEnv('OPENROUTER_API_KEY', 'test');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn().mockImplementation(async () => new Response('{}', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = expect(askOpenRouter(opts)).rejects.toMatchObject({ status: 503 });
    await vi.advanceTimersByTimeAsync(2000);
    await result;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
