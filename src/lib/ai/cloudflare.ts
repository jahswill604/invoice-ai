// Server only. Reads a secret token, so never import it from a client component.
// Cloudflare Workers AI, through its OpenAI-compatible endpoint. It needs only a Cloudflare account ID and API token.
// Cloudflare does not host Gemini itself. Its Google vision model is Gemma 4 (built from Gemini 3 research), which reads images.
// PDFs are refused here: upload a JPG or PNG.

const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const MAX_FILE_BYTES = 6_000_000;

export class CloudflareAiError extends Error {
  kind: 'not_configured' | 'unsupported' | 'request';
  status: number | undefined;
  constructor(kind: 'not_configured' | 'unsupported' | 'request', message: string, status?: number) {
    super(message);
    this.name = 'CloudflareAiError';
    this.kind = kind;
    this.status = status;
  }
}

export function isCloudflareConfigured(): boolean {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
}

// Sends one invoice image and one instruction, and returns the model's text answer.
// json: true (default) is for steps that must return JSON. json: false lets the model answer in plain prose.
export async function askCloudflare(opts: {
  system: string;
  instruction: string;
  file: { mime: string; bytes: Uint8Array };
  maxTokens?: number;
  timeoutMs?: number;
  json?: boolean;
}): Promise<string> {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) {
    throw new CloudflareAiError('not_configured', 'CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are not set.');
  }
  if (opts.file.mime === 'application/pdf') {
    throw new CloudflareAiError('unsupported', 'PDF files cannot be read yet. Please upload a photo (JPG or PNG).');
  }
  if (opts.file.bytes.byteLength > MAX_FILE_BYTES) {
    throw new CloudflareAiError('unsupported', 'This file is too large for the AI reader. Please upload a smaller file.');
  }

  const model = process.env.CLOUDFLARE_VISION_MODEL || DEFAULT_MODEL;
  const url = `data:${opts.file.mime};base64,${Buffer.from(opts.file.bytes).toString('base64')}`;
  const wantJson = opts.json !== false;

  let res: Response;
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/v1/chat/completions`, {
      method: 'POST',
      // The token goes in a header, never in the URL, so it cannot end up in logs.
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        model,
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
    throw new CloudflareAiError('request', 'The AI service could not be reached.');
  }
  // The response body is never shown to users because it can echo parts of the request.
  if (!res.ok) {
    const busy = res.status === 429 ? ' The free daily limit may be used up or the AI is busy. Please try again later.' : '';
    throw new CloudflareAiError('request', `The AI service returned an error (${res.status}).${busy}`, res.status);
  }

  const json = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: unknown } }[];
  } | null;
  const content = json?.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : '';
  if (!text.trim()) throw new CloudflareAiError('request', 'The AI service returned an empty answer.');
  // wantJson is only a hint for callers; parseModelJson later strips code fences around JSON.
  void wantJson;
  return text;
}
