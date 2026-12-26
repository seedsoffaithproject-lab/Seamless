import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';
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
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(rawMsg) || statusCandidate === 429) {
    return {
      status: 429,
      message:
        'AI quota or rate limit reached. Free-tier keys have limited quota (especially for Web Search). Wait a minute or enable billing on your Gemini API key in Google AI Studio.',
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

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });

    const jsonText = interaction.output_text?.trim();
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
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const text = interaction.output_text?.trim() || '';
    if (!text) {
      return {
        status: 502,
        body: { error: 'AI returned no grounded content. Please try again.' },
      };
    }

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

    return {
      status: 200,
      body: {
        text,
        sources,
        searchQueries: [],
      },
    };
  } catch (err: unknown) {
    const { status, message } = extractApiError(err);
    return { status, body: { error: message } };
  }
}
