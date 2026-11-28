/**
 * Server-only adapter for any OpenAI-compatible chat-completions API (OpenRouter by default).
 * Returns null on any failure (no key, timeout, bad JSON) so callers fall back to heuristics.
 * The live demo never blocks on the network.
 */

const BASE_URL = process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1";
const KEY = process.env.LLM_API_KEY || "";
const IS_OPENROUTER = BASE_URL.includes("openrouter.ai");

/**
 * Comma-separated list: the first id is the primary model, the rest are fallbacks.
 * On OpenRouter the whole list is sent as `models`, so a rate-limited free model hands off to the next.
 */
const DEFAULT_MODELS = "nvidia/nemotron-3.5-lightning:free,baidu/ernie-5.5-flash-preview:free,google/gemma-4-26b-a4b-it:free";
const MODELS = (process.env.LLM_MODEL || (IS_OPENROUTER ? DEFAULT_MODELS : ""))
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

export const llmConfigured = () => Boolean(KEY && MODELS.length);

function extractJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

async function call(body: Record<string, unknown>, timeoutMs: number) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${KEY}`,
      "X-Title": "WeakSpot",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return res;
}

/** Vision-capable chain, for questions whose diagrams matter. */
const DEFAULT_VISION = "nvidia/nemotron-3.5-super-vl:free,google/gemma-4-26b-a4b-it:free,google/gemma-4-31b-it:free";
export const VISION_MODELS = (process.env.LLM_VISION_MODEL || (IS_OPENROUTER ? DEFAULT_VISION : MODELS.join(",")))
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

interface ChatOpts {
  timeoutMs?: number;
  maxTokens?: number;
  /** Data URLs (or public URLs) of images to send with the user message. */
  images?: string[];
  /** Model chain to use instead of LLM_MODEL. */
  models?: string[];
  /** Let the model think before answering (slower, better at multi-step problems). */
  reasoning?: boolean;
}

export async function chatJSON<T>(system: string, user: string, opts: ChatOpts = {}): Promise<T | null> {
  const models = opts.models?.length ? opts.models : MODELS;
  if (!KEY || !models.length) return null;
  const timeoutMs = opts.timeoutMs ?? 8000;
  const content = opts.images?.length ? [{ type: "text", text: user }, ...opts.images.map((url) => ({ type: "image_url", image_url: { url } }))] : user;
  const base = {
    model: models[0],
    temperature: 0.2,
    max_tokens: opts.maxTokens ?? 300,
    messages: [
      { role: "system", content: system },
      { role: "user", content },
    ],
  };
  const body = {
    ...base,
    response_format: { type: "json_object" },
    // OpenRouter extras: model fallbacks, and (unless asked) no hidden "thinking" eating the token budget.
    ...(IS_OPENROUTER ? { reasoning: { enabled: Boolean(opts.reasoning) }, ...(models.length > 1 ? { models } : {}) } : {}),
  };
  try {
    let res = await call(body, timeoutMs);
    // Some providers reject the optional fields, so retry once with the plain request (the prompt still asks for JSON).
    if (res.status === 400) res = await call(base, timeoutMs);
    if (!res.ok) {
      console.warn(`[llm] ${res.status} ${await res.text().catch(() => "")}`.slice(0, 300));
      return null;
    }
    const data = await res.json();
    const content: string | undefined = data?.choices?.[0]?.message?.content;
    if (!content) return null;
    return extractJson(content) as T | null;
  } catch (err) {
    console.warn("[llm] request failed:", (err as Error).message);
    return null;
  }
}
