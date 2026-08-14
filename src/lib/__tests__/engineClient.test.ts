import { describe, expect, it } from 'vitest';
import { createEngineClient } from '../engineClient';

/**
 * jsdom (used by Vitest here) has no real Worker implementation, so
 * createEngineClient() exercises the inline fallback path in this suite —
 * the real dedicated-Worker path is exercised by the Playwright E2E suite,
 * which runs in an actual Chromium browser. Both paths share the exact same
 * `run`/`confirm`/`cancel` contract asserted below.
 */
describe('engineClient (inline fallback under jsdom)', () => {
  it('resolves a finished scenario run', async () => {
    const client = createEngineClient();
    const state = await client.run('weather-check');
    expect(state).not.toBeNull();
    expect(state?.phase).toBe('finished');
    client.dispose();
  });

  it('resolves an awaiting-confirmation scenario, then confirm() executes it', async () => {
    const client = createEngineClient();
    const pending = await client.run('happy-path');
    expect(pending?.phase).toBe('awaiting-confirmation');
    if (!pending) throw new Error('expected a pending state');
    const done = await client.confirm(pending, 'approve');
    expect(done?.phase).toBe('finished');
    expect(done?.output.status).toBe('completed');
    client.dispose();
  });

  it('cancel() resolves the in-flight run with null instead of hanging', async () => {
    const client = createEngineClient();
    const promise = client.run('happy-path');
    client.cancel();
    const result = await promise;
    expect(result).toBeNull();
    client.dispose();
  });
});
