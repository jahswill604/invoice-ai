// Server only. This file reads a secret key, so never import it from a client component.
// It is the single door to the AI service. Provider: AI_PROVIDER=gemini|groq|openrouter|cloudflare|anthropic, otherwise the first
// key found in this order: GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, ANTHROPIC_API_KEY, then Cloudflare (account ID + API token).
// File name kept so no other file changes.

import { CloudflareAiError, askCloudflare, isCloudflareConfigured } from './cloudflare';
import { GeminiError, askGemini, isGeminiConfigured } from './gemini';
import { GroqError, askGroq, isGroqConfigured } from './groq';
import { OpenRouterError, askOpenRouter, isOpenRouterConfigured } from './openrouter';

const API_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_MODEL = 'claude-sonnet-5-5';

export type AiMime = 'image/jpeg' | 'image/png' | 'application/pdf';
export type AiFile = { mime: AiMime; bytes: Uint8Array };

export class AiNotConfiguredError extends Error {
  constructor() {
    super('No AI key is set (GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, ANTHROPIC_API_KEY or CLOUDFLARE_API_TOKEN).');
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

// The file cannot be read by the current provider (for example a PDF with Groq). The message is safe to show.
export class AiUnsupportedFileError extends AiRequestError {
  constructor(message: string) {
    super(message);
    this.name = 'AiUnsupportedFileError';
  }
}

type Provider = 'gemini' | 'groq' | 'openrouter' | 'cloudflare' | 'anthropic';

function provider(): Provider {
  const chosen = process.env.AI_PROVIDER;
  if (chosen === 'gemini' || chosen === 'groq' || chosen === 'openrouter' || chosen === 'cloudflare' || chosen === 'anthropic') {
    return chosen;
  }
  if (isGeminiConfigured()) return 'gemini';
  if (isGroqConfigured()) return 'groq';
  if (isOpenRouterConfigured()) return 'openrouter';
  if (!process.env.ANTHROPIC_API_KEY && isCloudflareConfigured()) return 'cloudflare';
  return 'anthropic';
}

export function isAiConfigured(): boolean {
  const p = provider();
  if (p === 'gemini') return isGeminiConfigured();
  if (p === 'groq') return isGroqConfigured();
  if (p === 'openrouter') return isOpenRouterConfigured();
  if (p === 'cloudflare') return isCloudflareConfigured();
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

// Turns a provider's own error into the app's shared AI errors. Other errors pass through unchanged.
function translateError(error: unknown): unknown {
  if (
    error instanceof GeminiError ||
    error instanceof GroqError ||
    error instanceof OpenRouterError ||
    error instanceof CloudflareAiError
  ) {
    if (error.kind === 'not_configured') return new AiNotConfiguredError();
    if (error.kind === 'unsupported') return new AiUnsupportedFileError(error.message);
    return new AiRequestError(error.message, error.status);
  }
  return error;
}

// Step 1 of the design read: the "eyes". When Cloudflare is set up, the Cloudflare vision model looks at the file.
// Otherwise the normal provider does. json: false asks for a plain written answer (only honoured by Cloudflare).
export async function askVision(opts: {
  system: string;
  instruction: string;
  file: AiFile;
  maxTokens?: number;
  timeoutMs?: number;
  json?: boolean;
}): Promise<string> {
  if (!isCloudflareConfigured()) return askAboutFile(opts);
  try {
    return await askCloudflare(opts);
  } catch (error) {
    throw translateError(error);
  }
}

// Sends one invoice file and one instruction, and returns the model's text answer.
export async function askAboutFile(opts: {
  system: string;
  instruction: string;
  file: AiFile;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  const chosen = provider();

  if (chosen !== 'anthropic') {
    const ask = { gemini: askGemini, groq: askGroq, openrouter: askOpenRouter, cloudflare: askCloudflare }[chosen];
    try {
      return await ask(opts);
    } catch (error) {
      throw translateError(error);
    }
  }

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
