import { GoogleGenAI } from '@google/genai';

const PRIMARY_MODEL = 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_PROMPT_CHARS = 120_000;
const MAX_IMAGES = 3;
const MAX_IMAGE_BASE64_CHARS = 4_000_000;

export interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

interface IncomingImagePart {
  mimeType: string;
  data: string;
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY as a Secret in your Vercel Environment Variables (or Settings > Secrets) to use AI features.',
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isQuotaError(err: unknown): boolean {
  const anyErr = err as { statusCode?: number; status?: number; message?: string };
  const statusCandidate = Number(anyErr?.statusCode || anyErr?.status);
  const rawMsg = typeof anyErr?.message === 'string' ? anyErr.message : '';
  return (
    statusCandidate === 429 ||
    /RESOURCE_EXHAUSTED|429|quota|rate limit/i.test(rawMsg)
  );
}

function normalizeSchemaTypes(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(normalizeSchemaTypes);
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(src)) {
    if (key === 'type' && typeof val === 'string') {
      out[key] = val.toLowerCase();
    } else if (key === 'properties' && val && typeof val === 'object' && !Array.isArray(val)) {
      const props: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(val as Record<string, unknown>)) {
        props[pk] = normalizeSchemaTypes(pv);
      }
      out[key] = props;
    } else if (key === 'items') {
      out[key] = normalizeSchemaTypes(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

function sanitizeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { statusCode?: number; status?: number; message?: string };
  const rawMsg = typeof anyErr?.message === 'string' ? anyErr.message : 'AI request failed.';
  const statusCandidate = Number(anyErr?.statusCode || anyErr?.status);

  if (statusCandidate === 503) {
    return { status: 503, message: rawMsg };
  }
  if (
    /API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(rawMsg) ||
    statusCandidate === 401 ||
    statusCandidate === 403
  ) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in Vercel Environment Variables (or Settings > Secrets) and try again.',
    };
  }
  if (isQuotaError(err)) {
    return {
      status: 429,
      message:
        'AI quota or rate limit reached on your Gemini API key. Wait a minute or enable billing in Google AI Studio to raise your daily limit.',
    };
  }
  return {
    status: statusCandidate >= 400 && statusCandidate < 600 ? statusCandidate : 500,
    message: rawMsg.slice(0, 260),
  };
}

function validateImageParts(raw: unknown): IncomingImagePart[] {
  if (!Array.isArray(raw)) return [];
  const valid: IncomingImagePart[] = [];
  for (const item of raw.slice(0, MAX_IMAGES)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const mimeType = typeof rec.mimeType === 'string' ? rec.mimeType.trim().toLowerCase() : '';
    const data = typeof rec.data === 'string' ? rec.data.trim() : '';
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) continue;
    if (!data || data.length > MAX_IMAGE_BASE64_CHARS) continue;
    valid.push({ mimeType, data });
  }
  return valid;
}

export function parseRequestBody(rawBody: unknown): Record<string, unknown> {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return typeof rawBody === 'object' && !Array.isArray(rawBody)
    ? (rawBody as Record<string, unknown>)
    : {};
}

function extractUrlCitations(
  interaction: {
    steps?: Array<{
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    }>;
  },
): Array<{ title: string; url: string }> {
  const seenUrls = new Set<string>();
  const sources: Array<{ title: string; url: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url) {
              const safeUrl = sanitizeHttpUrl(ann.url);
              if (!safeUrl || seenUrls.has(safeUrl)) continue;
              seenUrls.add(safeUrl);
              let fallbackHost = safeUrl;
              try {
                fallbackHost = new URL(safeUrl).hostname.replace(/^www\./, '');
              } catch {
                // Keep URL fallback
              }
              sources.push({
                title: (ann.title || fallbackHost).trim(),
                url: safeUrl,
              });
            }
          }
        }
      }
    }
  }
  return sources;
}

export async function runStructuredGemini(rawBody: unknown): Promise<HandlerResult> {
  try {
    const body = parseRequestBody(rawBody);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
      return { status: 400, body: { error: 'Invalid or empty prompt.' } };
    }

    const rawSchema = body.responseSchema;
    if (!rawSchema || typeof rawSchema !== 'object' || Array.isArray(rawSchema)) {
      return { status: 400, body: { error: 'Invalid response schema.' } };
    }

    const schema = normalizeSchemaTypes(rawSchema) as Record<string, unknown>;
    const images = validateImageParts(body.imageParts);
    const ai = getAiClient();

    const input =
      images.length > 0
        ? [
            ...images.map((img) => ({
              type: 'image' as const,
              mime_type: img.mimeType,
              data: img.data,
            })),
            { type: 'text' as const, text: prompt },
          ]
        : prompt;

    const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
    let lastError: unknown = null;
    let outputText = '';
    let gotResponse = false;

    for (const model of modelsToTry) {
      try {
        // Use maxRetries: 0 so a free-tier 429 fails fast (~200ms) and moves to fallback
        // instead of hanging Vercel serverless functions during SDK backoff retries.
        const interaction = await ai.interactions.create(
          {
            model,
            input,
            store: false,
            stream: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
          },
          { maxRetries: 0 },
        );
        outputText = interaction.output_text?.trim() || '';
        gotResponse = true;
        break;
      } catch (err: unknown) {
        lastError = err;
        if (isQuotaError(err)) {
          continue;
        }
        throw err;
      }
    }

    if (!gotResponse) {
      throw lastError ?? new Error('AI request failed.');
    }

    const jsonText = outputText;
    if (!jsonText) {
      return {
        status: 502,
        body: { error: 'AI returned no structured content. Please try again.' },
      };
    }

    try {
      const data = JSON.parse(jsonText);
      return { status: 200, body: { data } };
    } catch {
      return {
        status: 502,
        body: { error: 'AI returned malformed JSON output. Please try again.' },
      };
    }
  } catch (err: unknown) {
    const { status, message } = extractApiError(err);
    return { status, body: { error: message } };
  }
}

export async function runSearchGemini(rawBody: unknown): Promise<HandlerResult> {
  try {
    const body = parseRequestBody(rawBody);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
      return { status: 400, body: { error: 'Invalid or empty search prompt.' } };
    }

    const ai = getAiClient();

    // Free-tier keys hit tight daily quotas on gemini-helium (20 req/day) and google_search.
    // Fail fast with maxRetries: 0, try grounded search first, then fall back to direct
    // Gemini reasoning so Coach keeps working smoothly without hanging or failing outright.
    const attempts: Array<{ model: string; useSearch: boolean }> = [
      { model: PRIMARY_MODEL, useSearch: true },
      { model: FALLBACK_MODEL, useSearch: true },
      { model: PRIMARY_MODEL, useSearch: false },
      { model: FALLBACK_MODEL, useSearch: false },
    ];

    let lastError: unknown = null;
    let outputText = '';
    let sources: Array<{ title: string; url: string }> = [];
    let gotResponse = false;
    let usedSearch = false;
    let usedModel = PRIMARY_MODEL;

    for (const attempt of attempts) {
      try {
        const effectivePrompt = attempt.useSearch
          ? prompt
          : `${prompt}\n\n(Note: Live web search is unavailable on this request due to API quota. Answer thoroughly using your best practical knowledge and do not invent URLs.)`;

        const interaction = await ai.interactions.create(
          {
            model: attempt.model,
            input: effectivePrompt,
            ...(attempt.useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
            store: false,
            stream: false,
          },
          { maxRetries: 0 },
        );
        outputText = interaction.output_text?.trim() || '';
        sources = attempt.useSearch ? extractUrlCitations(interaction) : [];
        usedSearch = attempt.useSearch;
        usedModel = attempt.model;
        gotResponse = true;
        break;
      } catch (err: unknown) {
        lastError = err;
        if (isQuotaError(err)) {
          continue;
        }
        throw err;
      }
    }

    if (!gotResponse) {
      throw lastError ?? new Error('AI request failed.');
    }

    const text = outputText;
    if (!text) {
      return {
        status: 502,
        body: { error: 'AI returned no content. Please try again.' },
      };
    }

    const fallbackNotice = usedSearch
      ? undefined
      : 'Generated with Gemini AI directly (live Web Search quota was reached on this API key, so web source links were omitted).';

    return {
      status: 200,
      body: {
        text,
        sources,
        searchQueries: [],
        webSearchUsed: usedSearch,
        modelUsed: usedModel,
        ...(fallbackNotice ? { fallbackNotice } : {}),
      },
    };
  } catch (err: unknown) {
    const { status, message } = extractApiError(err);
    return { status, body: { error: message } };
  }
}
