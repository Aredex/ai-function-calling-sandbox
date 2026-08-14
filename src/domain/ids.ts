/** Generates a run id. Uses crypto.randomUUID when available (browser, worker, Node 24), falls back otherwise. */
export function newId(prefix: string): string {
  const cryptoObj: { randomUUID?: () => string } | undefined =
    typeof crypto === 'undefined' ? undefined : crypto;
  const suffix = cryptoObj?.randomUUID
    ? cryptoObj.randomUUID()
    : Math.random().toString(36).slice(2);
  return `${prefix}_${suffix}`;
}
