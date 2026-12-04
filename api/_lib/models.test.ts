import { describe, expect, test, vi } from 'vitest';
import { candidateModels, generateWithFallback, isModelBusy, isModelNotFound, rankListedModels } from './models.js';

const notFound = () => new Error('{"error":{"code":404,"message":"models/x is not found","status":"NOT_FOUND"}}');
const busy = () =>
  new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}');

describe('isModelBusy', () => {
  test('recognises the Gemini 503 high-demand error seen in production, and quota limits', () => {
    expect(isModelBusy(busy())).toBe(true);
    expect(isModelBusy({ status: 429 })).toBe(true);
  });
  test('does not treat a bad key or a bad request as busy', () => {
    expect(isModelBusy(new Error('{"error":{"code":400,"message":"API key not valid"}}'))).toBe(false);
  });
});

describe('isModelNotFound', () => {
  test('recognises the Gemini 404 seen in production', () => {
    expect(isModelNotFound(notFound())).toBe(true);
    expect(isModelNotFound({ status: 404 })).toBe(true);
  });
  test('does not treat quota, auth or network errors as not-found', () => {
    expect(isModelNotFound({ status: 429 })).toBe(false);
    expect(isModelNotFound(new Error('API key not valid'))).toBe(false);
  });
});

describe('candidateModels', () => {
  test('puts the preferred model first, then the configured one, without duplicates', () => {
    expect(candidateModels('gemini-flash-latest', 'gemini-2.5-flash')).toEqual([
      'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite',
    ]);
    expect(candidateModels().slice(0, 2)).toEqual(['gemini-flash-lite-latest', 'gemini-2.5-flash-lite']);
    expect(candidateModels()[0]).toBe('gemini-flash-lite-latest');
    expect(candidateModels('meu-modelo')[0]).toBe('meu-modelo');
  });
});

describe('rankListedModels', () => {
  test('keeps usable flash models: stable lite, stable flash, then previews; drops the rest', () => {
    const ranked = rankListedModels([
      { name: 'models/gemini-2.5-flash-lite', supportedActions: ['generateContent'] },
      { name: 'models/gemini-3-flash-preview', supportedActions: ['generateContent'] },
      { name: 'models/gemini-2.5-flash', supportedActions: ['generateContent'] },
      { name: 'models/gemini-flash-latest', supportedActions: ['generateContent'] },
      { name: 'models/gemini-2.5-flash-image', supportedActions: ['generateContent'] },
      { name: 'models/gemini-embedding-001', supportedActions: ['embedContent'] },
      { name: 'models/gemini-2.5-pro', supportedActions: ['generateContent'] },
      { name: 'models/gemini-1.5-flash', supportedActions: ['countTokens'] },
    ]);
    expect(ranked).toEqual(['gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-3-flash-preview']);
  });
});

describe('generateWithFallback', () => {
  test('moves on to the next known name when a model is not found', async () => {
    const run = vi.fn().mockRejectedValueOnce(notFound()).mockResolvedValueOnce('{"ok":1}');
    const out = await generateWithFallback({ run, list: vi.fn() });
    expect(out).toEqual({ text: '{"ok":1}', model: 'gemini-2.5-flash-lite' });
    expect(run.mock.calls.map((c) => c[0])).toEqual(['gemini-flash-lite-latest', 'gemini-2.5-flash-lite']);
  });
  test('asks which models the key can use when every known name is not found', async () => {
    const run = vi.fn(async (m: string) => {
      if (m === 'gemini-9-flash') return 'ok';
      throw notFound();
    });
    const list = vi.fn().mockResolvedValue([{ name: 'models/gemini-9-flash', supportedActions: ['generateContent'] }]);
    const out = await generateWithFallback({ run, list });
    expect(out.model).toBe('gemini-9-flash');
    expect(list).toHaveBeenCalledTimes(1);
  });
  test('moves on to the next model when one is overloaded', async () => {
    const run = vi.fn().mockRejectedValueOnce(busy()).mockResolvedValueOnce('{"ok":1}');
    const out = await generateWithFallback({ run, list: vi.fn() });
    expect(out.model).toBe('gemini-2.5-flash-lite');
  });
  test('reports the busy error when every model is overloaded', async () => {
    const run = vi.fn().mockRejectedValue(busy());
    await expect(generateWithFallback({ run, list: vi.fn().mockResolvedValue([]) })).rejects.toThrow(/high demand/);
  });
  test('does not hide other errors behind the fallback', async () => {
    const run = vi.fn().mockRejectedValue(new Error('{"error":{"code":400,"message":"API key not valid"}}'));
    await expect(generateWithFallback({ run, list: vi.fn() })).rejects.toThrow(/API key not valid/);
    expect(run).toHaveBeenCalledTimes(1);
  });
  test('gives up with the not-found error when the key has no usable model', async () => {
    const run = vi.fn().mockRejectedValue(notFound());
    await expect(generateWithFallback({ run, list: vi.fn().mockResolvedValue([]) })).rejects.toThrow(/NOT_FOUND/);
  });
});
