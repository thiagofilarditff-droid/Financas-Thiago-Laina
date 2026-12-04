// Picks which Gemini model to use. Model names change over time and not every key sees every
// alias, so the function tries a few known names and, if all are "not found", asks Google which
// models this key can use.

// Lite models first: reading an invoice is mostly transcription, and they answer several times faster.
export const DEFAULT_MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];

export type ListedModel = { name?: string; supportedActions?: string[] };

export function candidateModels(configured?: string, preferred?: string): string[] {
  const all = [preferred, configured?.trim(), ...DEFAULT_MODELS].filter((m): m is string => !!m);
  return [...new Set(all)];
}

function messageOf(err: unknown): string {
  const m = (err as { message?: unknown } | null)?.message;
  return typeof m === 'string' ? m : '';
}

export function errorStatus(err: unknown): number | undefined {
  const e = err as { status?: unknown; code?: unknown } | null;
  if (typeof e?.status === 'number') return e.status;
  if (typeof e?.code === 'number') return e.code;
  const m = /"code":\s*(\d{3})/.exec(messageOf(err));
  return m ? Number(m[1]) : undefined;
}

/** The model is busy, out of free quota or failing on Google's side: another model may still work. */
export function isModelBusy(err: unknown): boolean {
  const status = errorStatus(err);
  if (status === 429 || status === 500 || status === 503) return true;
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand/i.test(messageOf(err));
}

export function isModelNotFound(err: unknown): boolean {
  const e = err as { status?: number; code?: number; message?: string } | null;
  if (e?.status === 404 || e?.code === 404) return true;
  const msg = typeof e?.message === 'string' ? e.message : '';
  return /\bNOT_FOUND\b|"code":\s*404/.test(msg);
}

const EXCLUDED = /(image|tts|live|audio|embedding|robotics|computer|vision|thinking|learnlm|gemma|aqa|imagen|veo|8b)/i;

/** Flash models that can generate content, best first: stable lite, stable flash, then previews; newest first. */
export function rankListedModels(models: ListedModel[]): string[] {
  const scored: { name: string; score: number }[] = [];
  for (const m of models) {
    const name = (m.name ?? '').replace(/^models\//, '');
    if (!/^gemini-/.test(name) || !/flash/.test(name) || EXCLUDED.test(name)) continue;
    if (m.supportedActions && !m.supportedActions.includes('generateContent')) continue;
    const group = (/(preview|exp)/.test(name) ? 2 : 0) + (/lite/.test(name) ? 0 : 1);
    const version = /latest/.test(name) ? 99 : parseFloat(/gemini-(\d+(?:\.\d+)?)/.exec(name)?.[1] ?? '0');
    scored.push({ name, score: group * 1000 - version });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.name);
}

export async function generateWithFallback(opts: {
  configured?: string;
  preferred?: string;
  run: (model: string) => Promise<string>;
  list: () => Promise<ListedModel[]>;
}): Promise<{ text: string; model: string }> {
  const tried = new Set<string>();
  let lastErr: unknown;
  const attempt = async (model: string) => {
    tried.add(model);
    try {
      return { text: await opts.run(model), model };
    } catch (err) {
      if (!isModelNotFound(err) && !isModelBusy(err)) throw err;
      lastErr = err;
      return null;
    }
  };
  for (const model of candidateModels(opts.configured, opts.preferred)) {
    const ok = await attempt(model);
    if (ok) return ok;
  }
  let listed: ListedModel[];
  try {
    listed = await opts.list();
  } catch {
    throw lastErr;
  }
  for (const model of rankListedModels(listed).filter((m) => !tried.has(m)).slice(0, 3)) {
    const ok = await attempt(model);
    if (ok) return ok;
  }
  throw lastErr;
}
