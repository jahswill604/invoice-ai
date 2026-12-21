// Server only. Reads a secret key, so never import it from a client component.
// OpenRouter provider (OpenAI-compatible). Free models read images only here; PDFs are refused.

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'google/gemma-4-31b-it:free';
const BACKUP_MODEL = 'nvidia/nemotron-3.5-super-vl:free';

export class OpenRouterError extends Error {
  kind: 'not_configured' | 'unsupported' | 'request';
  status: number | undefined;
  constructor(kind: 'not_configured' | 'unsupported' | 'request', message: string, status?: number) {
    super(message);
    this.name = 'OpenRouterError';
    this.kind = kind;
    this.status = status;
  }
}

export function isOpenRouterConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

// Error bodies are never shown: they can echo parts of the request.
function failure(status: number): OpenRouterError {
  const message =
    status === 429
      ? 'The free AI models are busy or the daily free limit is used up (429).'
      : `The AI service returned an error (${status}).`;
  return new OpenRouterError('request', message, status);
}

export async function askOpenRouter(opts: {
  system: string;
  instruction: string;
  file: { mime: string; bytes: Uint8Array };
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new OpenRouterError('not_configured', 'OPENROUTER_API_KEY is not set.');
  if (opts.file.mime === 'application/pdf') {
    throw new OpenRouterError('unsupported', 'PDF files cannot be read yet. Please upload a photo (JPG or PNG).');
  }

  const primary = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  const url = `data:${opts.file.mime};base64,${Buffer.from(opts.file.bytes).toString('base64')}`;

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        // OpenRouter tries these in order, so a busy first model falls back without a second request from us.
        models: [...new Set([primary, BACKUP_MODEL])],
        temperature: 0,
        max_tokens: opts.maxTokens ?? 8000,
        messages: [
          { role: 'system', content: opts.system },
          {
            role: 'user',
            content: [
              { type: 'text', text: opts.instruction },
              { type: 'image_url', image_url: { url } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 100_000),
    });
  } catch {
    throw new OpenRouterError('request', 'The AI service could not be reached.');
  }
  if (!res.ok) throw failure(res.status);

  const json = (await res.json().catch(() => null)) as {
    error?: { code?: number };
    choices?: { message?: { content?: string | null } }[];
  } | null;
  // OpenRouter can report a provider error inside a 200 answer.
  if (json?.error) throw failure(Number(json.error.code) || 502);
  const text = json?.choices?.[0]?.message?.content;
  if (!text) throw new OpenRouterError('request', 'The AI service returned an empty answer.');
  return text;
}
