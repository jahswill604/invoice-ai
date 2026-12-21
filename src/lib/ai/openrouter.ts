// Server only. Reads a secret key, so never import it from a client component.
// OpenRouter provider (OpenAI-compatible). Free models read images only here; PDFs are refused.

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'google/gemma-4-31b-it:free';
// Backups are tried in order. They are deliberately hosted by different providers, because the
// last error OpenRouter reports comes from the final model, and one provider outage (for example
// Nvidia returning 503) must not take down every model in the list.
const BACKUP_MODELS = ['inclusionai/ling-3.0-flash-vl:free', 'nvidia/nemotron-3.5-super-vl:free'];

// Free models are often briefly overloaded, so a gateway-type failure is tried once more.
const RETRY_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAY_MS = 1500;
const MIN_TIME_FOR_RETRY_MS = 10_000;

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

type ReplyBody = {
  error?: { code?: number | string; message?: string; metadata?: { provider_name?: string } };
  choices?: { message?: { content?: string | null } }[];
};

// Error bodies are never shown to the user: they can echo parts of the request.
function failure(status: number): OpenRouterError {
  const message =
    status === 429
      ? 'The free AI models are busy or the daily free limit is used up (429).'
      : `The AI service returned an error (${status}).`;
  return new OpenRouterError('request', message, status);
}

// Server log only (Vercel runtime logs). Keeps the status, the provider name and a short message.
// Never logs the request, the image or the full body.
function logProblem(status: number, json: ReplyBody | null): void {
  const e = json?.error;
  console.error(
    '[openrouter]',
    JSON.stringify({
      status,
      code: e?.code,
      provider: e?.metadata?.provider_name,
      message: typeof e?.message === 'string' ? e.message.slice(0, 200) : undefined,
    }),
  );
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
  const body = JSON.stringify({
    // OpenRouter tries these in order, so a busy first model falls back without a second request from us.
    models: [...new Set([primary, ...BACKUP_MODELS])],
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
  });

  // One deadline for all attempts, so a retry can never push the call past the hosting time limit.
  const deadline = Date.now() + (opts.timeoutMs ?? 100_000);

  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body,
        signal: AbortSignal.timeout(Math.max(1000, deadline - Date.now())),
      });
    } catch {
      throw new OpenRouterError('request', 'The AI service could not be reached.');
    }

    const json = (await res.json().catch(() => null)) as ReplyBody | null;
    // OpenRouter can report a provider error inside a 200 answer.
    const status = !res.ok ? res.status : json?.error ? Number(json.error.code) || 502 : 0;

    if (status === 0) {
      const text = json?.choices?.[0]?.message?.content;
      if (!text) throw new OpenRouterError('request', 'The AI service returned an empty answer.');
      return text;
    }

    logProblem(status, json);
    const canRetry = attempt < 2 && RETRY_STATUSES.has(status) && deadline - Date.now() > MIN_TIME_FOR_RETRY_MS;
    if (!canRetry) throw failure(status);
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
}
