import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewWithRecovery, verify } from '../api/review';
const text = 'Build a website. No checkout.';
const good = JSON.stringify({
  items: [
    { topic: 'Features', quote: 'checkout' },
    { topic: 'Features', quote: 'Stripe' },
  ],
});
test('Server enforces the item limit independently of Gemini response formatting', () => {
  const item = { topic: 'Deliverable', quote: 'website' };
  assert.doesNotThrow(() => verify(text, { items: Array(40).fill(item) }));
  assert.throws(() => verify(text, { items: Array(41).fill(item) }));
});
for (const failure of [502, 503, 504, 500, 408, 'malformed', 'schema', 'empty', 'network']) {
  test('Recover once from ' + failure, async () => {
    let calls = 0;
    const result = await reviewWithRecovery(
      text,
      async () => {
        if (++calls === 2) return good;
        if (failure === 'network') throw new TypeError('fetch failed');
        if (failure === 'schema') return '{"items":[{"topic":"Wrong"}]}';
        if (failure === 'malformed') return '{';
        if (failure === 'empty') return undefined;
        throw { status: failure };
      },
      new AbortController().signal,
      0,
    );
    assert.equal(calls, 2);
    assert.deepEqual(
      result.suggestions?.map((f) => [f.quote, f.status]),
      [['No checkout', 'Excluded']],
    );
  });
}
for (const status of [400, 401, 403, 404, 429, 502, 504]) {
  test('Safe failure for ' + status, async () => {
    let calls = 0;
    const result = await reviewWithRecovery(
      text,
      async () => {
        calls++;
        throw { status, message: 'sensitive' };
      },
      new AbortController().signal,
      0,
    );
    assert.equal(calls, status >= 500 ? 2 : 1);
    assert.equal(
      result.code,
      status === 429
        ? 'rate_limit'
        : status === 504
          ? 'timeout'
          : status === 502
            ? 'temporary'
            : 'configuration',
    );
    assert.ok(!JSON.stringify(result).includes('sensitive'));
  });
}
test('Stop on client cancellation', async () => {
  const controller = new AbortController();
  let n = 0;
  await assert.rejects(
    reviewWithRecovery(
      text,
      async () => {
        n++;
        controller.abort();
        throw { status: 502 };
      },
      controller.signal,
      0,
    ),
  );
  assert.equal(n, 1);
});
test('Never treat two invalid responses as a verified review', async () => {
  assert.deepEqual(await reviewWithRecovery(text, async () => '{}', new AbortController().signal, 0), {
    code: 'invalid_response',
    attempts: 2,
  });
});
