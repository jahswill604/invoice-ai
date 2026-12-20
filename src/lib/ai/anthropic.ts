// Server only. This file reads a secret key, so never import it from a client component.

const API_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_MODEL = 'claude-sonnet-5-5';

export type AiMime = 'image/jpeg' | 'image/png' | 'application/pdf';
export type AiFile = { mime: AiMime; bytes: Uint8Array };

export class AiNotConfiguredError extends Error {
  constructor() {
    super('ANTHROPIC_API_KEY is not set.');
    this.name = 'AiNotConfiguredError';
  }
}

export class AiRequestError extends Error {
  status: number | undefined;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AiRequestError';
    this.status = status;
  }
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

// Sends one invoice file and one instruction, and returns the model's text answer.
export async function askAboutFile(opts: {
  system: string;
  instruction: string;
  file: AiFile;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AiNotConfiguredError();

  const data = Buffer.from(opts.file.bytes).toString('base64');
  const fileBlock =
    opts.file.mime === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: opts.file.mime, data } }
      : { type: 'image', source: { type: 'base64', media_type: opts.file.mime, data } };

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
        max_tokens: opts.maxTokens ?? 8000,
        system: opts.system,
        messages: [{ role: 'user', content: [fileBlock, { type: 'text', text: opts.instruction }] }],
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 100_000),
    });
  } catch {
    throw new AiRequestError('The AI service could not be reached.');
  }
  // The response body is never shown to users because it can echo parts of the request.
  if (!res.ok) throw new AiRequestError(`The AI service returned an error (${res.status}).`, res.status);

  const json = (await res.json().catch(() => null)) as {
    content?: { type: string; text?: string }[];
  } | null;
  const text = (json?.content ?? [])
    .filter((b) => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text as string)
    .join('\n');
  if (!text) throw new AiRequestError('The AI service returned an empty answer.');
  return text;
}
