import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { generateWithFallback, type ListedModel } from './_lib/models.js';
import { ERROR_MESSAGES, GENERATE_TIMEOUT_MS, ParseError, parseInvoicePdf, type Generate } from './_lib/parseInvoice.js';

const bodySchema = z.object({
  fileBase64: z.string().min(1),
  cards: z
    .array(z.object({ id: z.string(), name: z.string(), bank: z.string(), holder: z.string() }))
    .default([]),
});

let lastGoodModel: string | undefined; // remembered while this server instance stays warm

const realGenerate: Generate = async ({ pdfBase64, systemPrompt, userPrompt, responseSchema }) => {
  // v1beta serves the "-latest" aliases and the full structured-output features.
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: {
      apiVersion: 'v1beta',
      // One quick retry per model; then the fallback moves on to another model instead of
      // spending the whole time budget waiting on a busy one.
      retryOptions: { attempts: 2, initialDelay: 0.5, maxDelay: 2 },
    },
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);
  try {
    const { text, model } = await generateWithFallback({
      preferred: lastGoodModel,
      run: async (model) => {
        const started = Date.now();
        try {
          const response = await ai.models.generateContent({
            model,
            contents: {
              parts: [{ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } }, { text: userPrompt }],
            },
            config: {
              systemInstruction: systemPrompt,
              temperature: 0.1,
              responseMimeType: 'application/json',
              responseSchema: responseSchema as never,
              abortSignal: controller.signal,
            },
          });
          const u = response.usageMetadata;
          console.info(
            `[parse-invoice] ok model=${model} ms=${Date.now() - started} in=${u?.promptTokenCount} out=${u?.candidatesTokenCount} thinking=${u?.thoughtsTokenCount ?? 0}`,
          );
          return response.text ?? '';
        } catch (err) {
          console.error(`[parse-invoice] attempt model=${model} ms=${Date.now() - started} failed`);
          throw err;
        }
      },
      list: async () => {
        const listed: ListedModel[] = [];
        for await (const m of await ai.models.list()) listed.push({ name: m.name, supportedActions: m.supportedActions });
        return listed;
      },
    });
    lastGoodModel = model;
    return text;
  } finally {
    clearTimeout(timer);
  }
};

function fail(res: VercelResponse, status: keyof typeof ERROR_MESSAGES) {
  return res.status(status).json({ error: ERROR_MESSAGES[status] });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !anonKey) {
    if (token) console.error('[parse-invoice] failed status=502 reason=config-ausente (SUPABASE_URL/SUPABASE_ANON_KEY)');
    return fail(res, token ? 502 : 401);
  }
  try {
    const { data, error } = await createClient(url, anonKey).auth.getUser(token);
    if (error || !data.user) return fail(res, 401);
  } catch {
    return fail(res, 401);
  }

  const body = bodySchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Pedido inválido.' });

  try {
    const result = await parseInvoicePdf(body.data.fileBase64, body.data.cards, realGenerate);
    return res.status(200).json(result);
  } catch (err) {
    const status = err instanceof ParseError ? err.status : 502;
    // Logged: status, error class and a short technical reason. Never the PDF or its contents.
    const reason = err instanceof ParseError && err.reason ? ` reason=${err.reason}` : '';
    console.error(`[parse-invoice] failed status=${status} class=${err instanceof Error ? err.name : 'unknown'}${reason}`);
    return fail(res, status);
  }
}
