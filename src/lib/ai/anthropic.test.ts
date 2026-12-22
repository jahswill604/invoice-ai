import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiRequestError, askAboutFile } from './anthropic';

const opts = { system: 'sys', instruction: 'go', file: { mime: 'image/png' as const, bytes: new Uint8Array([1, 2, 3]) } };
const geminiOk = () =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }), { status: 200 });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('askAboutFile fallback', () => {
  it('uses Gemini when OpenRouter is down and a Gemini key exists', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('AI_PROVIDER', 'openrouter');
    vi.stubEnv('OPENROUTER_API_KEY', 'or');
    vi.stubEnv('GEMINI_API_KEY', 'g');
    const fetchMock = vi.fn(async (url: string) =>
      url.includes('openrouter.ai') ? new Response('{}', { status: 400 }) : geminiOk(),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(askAboutFile(opts)).resolves.toBe('{"ok":true}');
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('generativelanguage'))).toBe(true);
  });

  it('keeps the original error when there is no Gemini key', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('AI_PROVIDER', 'openrouter');
    vi.stubEnv('OPENROUTER_API_KEY', 'or');
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 400 })));
    await expect(askAboutFile(opts)).rejects.toBeInstanceOf(AiRequestError);
  });

  it('reports the Gemini error when both fail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('AI_PROVIDER', 'openrouter');
    vi.stubEnv('OPENROUTER_API_KEY', 'or');
    vi.stubEnv('GEMINI_API_KEY', 'g');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 400 })));
    await expect(askAboutFile(opts)).rejects.toMatchObject({ status: 400 });
  });
});
