// Server only. This file reads a secret key, so never import it from a client component.

const API_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Groq retired the Llama 4 vision models (that caused error 404). Qwen 3.8 is the current vision model.
// Check https://console.groq.com/docs/vision if this ever returns 404 again.
const DEFAULT_MODEL = 'qwen/qwen3.8-27b';
// Stay safely below Groq's image size limits.
const MAX_IMAGE_BYTES = 3_000_000;

export type GroqFile = { mime: string; bytes: Uint8Array };

export class GroqError extends Error {
  kind: 'not_configured' | 'unsupported' | 'request';
  status: number | undefined;
  constructor(kind: 'not_configured' | 'unsupported' | 'request', message: string, status?: number) {
    super(message);
    this.name = 'GroqError';
    this.kind = kind;
    this.status = status;
  }
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY);
}

// Sends one invoice image and one instruction, and returns the model's text answer.
// Groq reads images only, so PDFs are refused with a clear message.
export async function askGroq(opts: {
  system: string;
  instruction: string;
  file: { mime: string; bytes: Uint8Array };
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new GroqError('not_configured', 'GROQ_API_KEY is not set.');
  if (opts.file.mime === 'application/pdf') {
    throw new GroqError(
      'unsupported',
      'The AI reader cannot open PDFs yet. Please upload a JPG or PNG photo or screenshot of the invoice.',
    );
  }
  if (opts.file.bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new GroqError('unsupported', 'This image is too large for the AI reader. Please upload a smaller photo.');
  }

  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  // Qwen 3 models: switch thinking off (faster, no <think> text in the answer) and ask for JSON only.
  const qwen = model.startsWith('qwen/qwen3');
  const dataUrl = `data:${opts.file.mime};base64,${Buffer.from(opts.file.bytes).toString('base64')}`;

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_completion_tokens: Math.min(opts.maxTokens ?? 8000, 8000),
        ...(qwen ? { reasoning_effort: 'none', response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: opts.system },
          {
            role: 'user',
            content: [
              { type: 'text', text: opts.instruction },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 100_000),
    });
  } catch {
    throw new GroqError('request', 'The AI service could not be reached.');
  }
  // The response body is never shown to users because it can echo parts of the request.
  if (!res.ok) throw new GroqError('request', `The AI service returned an error (${res.status}).`, res.status);

  const json = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: unknown } }[];
  } | null;
  const text = json?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new GroqError('request', 'The AI service returned an empty answer.');
  return text;
}
