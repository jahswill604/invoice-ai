// Server only. This file reads a secret key, so never import it from a client component.
// Google Gemini reads images AND PDFs, and has a free tier that needs no credit card.

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
// Check https://ai.google.dev/gemini-api/docs/models if this ever returns 404. GEMINI_MODEL overrides it.
const DEFAULT_MODEL = 'gemini-3.8-flash';
// The lighter model that writes the long description of the form. GEMINI_DESCRIBE_MODEL overrides it.
export const DEFAULT_DESCRIBE_MODEL = 'gemini-3.5-flash-lite';
// Inline file data must stay well below Google's request size limit (about 20 MB in total).
const MAX_FILE_BYTES = 12_000_000;

// Gemini often answers 503 ("high demand") for a moment. Those statuses are tried once more on the same model,
// then the other Gemini model is tried, so a busy model does not end in the standard layout.
const RETRY_STATUSES = new Set([500, 502, 503, 504]);
const RETRY_DELAY_MS = 1500;
const MIN_TIME_FOR_RETRY_MS = 10_000;

export class GeminiError extends Error {
  kind: 'not_configured' | 'unsupported' | 'request';
  status: number | undefined;
  constructor(kind: 'not_configured' | 'unsupported' | 'request', message: string, status?: number) {
    super(message);
    this.name = 'GeminiError';
    this.kind = kind;
    this.status = status;
  }
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

// The model that is tried when the first one keeps failing. The two Gemini models back each other up.
function backupModel(primary: string): string {
  const main = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const light = process.env.GEMINI_DESCRIBE_MODEL || DEFAULT_DESCRIBE_MODEL;
  return primary === light ? main : light;
}

// One request to one model. Throws GeminiError. An HTTP failure carries the status so the caller can decide to retry.
async function callGemini(
  key: string,
  model: string,
  opts: {
    system: string;
    instruction: string;
    file: { mime: string; bytes: Uint8Array };
    maxTokens?: number;
    json?: boolean;
  },
  timeoutMs: number,
): Promise<string> {
  const data = Buffer.from(opts.file.bytes).toString('base64');
  // Gemini 3 models: keep thinking short (faster, fewer tokens against the free limits).
  const thinking = model.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: 'low' } } : {};
  const jsonMode = opts.json === false ? {} : { responseMimeType: 'application/json' };

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      // The key goes in a header, never in the URL, so it cannot end up in logs.
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [
          {
            role: 'user',
            parts: [{ inlineData: { mimeType: opts.file.mime, data } }, { text: opts.instruction }],
          },
        ],
        generationConfig: {
          maxOutputTokens: opts.maxTokens ?? 8000,
          ...jsonMode,
          ...thinking,
        },
      }),
      signal: AbortSignal.timeout(Math.max(1000, timeoutMs)),
    });
  } catch {
    throw new GeminiError('request', 'The AI service could not be reached.');
  }
  // The response body is never shown to users because it can echo parts of the request.
  if (!res.ok) {
    // Server log only (Vercel runtime logs). Status and model only, never the request or the body.
    console.error('[gemini]', JSON.stringify({ status: res.status, model }));
    const busy = res.status === 429 ? ' The AI is busy, please wait a minute and try again.' : '';
    throw new GeminiError('request', `The AI service returned an error (${res.status}).${busy}`, res.status);
  }

  const json = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: unknown; thought?: boolean }[] } }[];
    promptFeedback?: { blockReason?: string };
  } | null;
  if (json?.promptFeedback?.blockReason) {
    throw new GeminiError('request', 'The AI service declined to read this file.');
  }
  const text = (json?.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text as string)
    .join('\n');
  if (!text.trim()) throw new GeminiError('request', 'The AI service returned an empty answer.');
  return text;
}

// Sends one invoice file (image or PDF) and one instruction, and returns the model's text answer.
// model: use a different Gemini model for this one call. json: false lets the model answer in plain prose.
// A busy model (503 and similar) is retried once, then the other Gemini model is tried, all inside one deadline.
export async function askGemini(opts: {
  system: string;
  instruction: string;
  file: { mime: string; bytes: Uint8Array };
  maxTokens?: number;
  timeoutMs?: number;
  model?: string;
  json?: boolean;
}): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError('not_configured', 'GEMINI_API_KEY is not set.');
  if (opts.file.bytes.byteLength > MAX_FILE_BYTES) {
    throw new GeminiError('unsupported', 'This file is too large for the AI reader. Please upload a smaller file.');
  }

  const primary = opts.model || process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const models = [...new Set([primary, backupModel(primary)])];
  // One deadline for every attempt, so retries can never push the call past the hosting time limit.
  const deadline = Date.now() + (opts.timeoutMs ?? 100_000);

  let lastError: GeminiError | null = null;
  for (const model of models) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await callGemini(key, model, opts, deadline - Date.now());
      } catch (error) {
        // Only an HTTP failure is worth another try. Anything else (blocked file, no network) is final.
        if (!(error instanceof GeminiError) || error.status === undefined) throw error;
        lastError = error;
        const canRetry = attempt === 1 && RETRY_STATUSES.has(error.status) && deadline - Date.now() > MIN_TIME_FOR_RETRY_MS;
        if (!canRetry) break;
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
    if (deadline - Date.now() < 3000) break;
  }
  throw lastError ?? new GeminiError('request', 'The AI service could not be reached.');
}
