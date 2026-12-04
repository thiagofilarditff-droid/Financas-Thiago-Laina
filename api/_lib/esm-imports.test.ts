import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vercel runs the functions as native ESM: a relative import without ".js" fails at startup
// with ERR_MODULE_NOT_FOUND (the invoice reader then answers 502 to every request).
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') && !path.endsWith('.test.ts') ? [path] : [];
  });
}

describe('api functions use ESM-safe relative imports', () => {
  it('every runtime relative import ends in .js', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles('api')) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        const m = line.match(/^\s*(?:import|export)\s+(?!type\b)[^'"]*from\s+['"](\.{1,2}\/[^'"]+)['"]/);
        if (m && !m[1].endsWith('.js')) offenders.push(`${file}:${i + 1} ${m[1]}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
