import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Belt-and-suspenders check for 08-seguridad-privacidad.md ("nunca usar
 * innerHTML con entrada del visitante ni ejecutar código pegado"). The
 * eslint no-restricted-syntax rules already forbid this at lint time; this
 * test asserts it directly over the source tree so a regression fails `pnpm
 * test` too, independent of lint configuration.
 */

const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === '__tests__' || entry.endsWith('.test.ts') || entry.endsWith('.test.tsx'))
      continue;
    const full = join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      collectFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('no unsafe HTML sinks in application source', () => {
  const files = collectFiles(SRC_DIR);

  it('scans at least the expected application files', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it('never uses innerHTML or dangerouslySetInnerHTML', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      if (/\.innerHTML\s*=/.test(content) || /dangerouslySetInnerHTML/.test(content)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('never uses eval or the Function constructor', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      if (/\beval\(/.test(content) || /new Function\(/.test(content)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
