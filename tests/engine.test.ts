import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extract,
  questions,
  report,
  evidence,
  reviewed,
  clashes,
  wordings,
  type Status,
  type Topic,
} from '../src/engine';
import { project, update, selection, protectedReason, pending } from '../src/review';
import { examples } from '../src/examples';
import { verify } from '../api/review';

const cases: [string, Topic, Status, string][] = [
  [examples[0].text, 'Deliverable', 'Confirmed', 'cake order form'],
  [examples[0].text, 'Form fields', 'Unclear', 'simple'],
  [examples[0].text, 'Payments', 'Excluded', 'No online payments'],
  [examples[1].text, 'Deliverable', 'Confirmed', 'booking form'],
  [examples[1].text, 'Order confirmation', 'Excluded', 'No automatic reservations'],
  [examples[2].text, 'Form fields', 'Confirmed', 'Collect name and email'],
  [examples[2].text, 'Deliverable', 'Confirmed', 'registration form'],
  [examples[3].text, 'Design', 'Unclear', 'modern'],
  [
    'Create a catering enquiry form. Staff must approve each enquiry.',
    'Deliverable',
    'Confirmed',
    'catering enquiry form',
  ],
  ['Build a site with no checkout.', 'Payments', 'Excluded', 'no checkout'],
  ['We need a website without login.', 'Features', 'Excluded', 'without login'],
  ['Maybe add Stripe later.', 'Payments', 'Unclear', 'Maybe add Stripe later'],
  ['Please launch by 12 May 2027.', 'Launch date', 'Confirmed', '12 May 2027'],
  ['Launch by 2027-07-08.', 'Launch date', 'Confirmed', '2027-07-08'],
  ['Launch by 31 February 2027.', 'Launch date', 'Unclear', 'Launch by 31 February 2027'],
  ['We will provide copy and photos.', 'Content owner', 'Confirmed', 'We will provide copy and photos'],
  ['A mobile app for Android.', 'Technology', 'Confirmed', 'Android'],
  ['Budget is ₹50,000.', 'Budget', 'Confirmed', '₹50,000'],
  ['Pages: Home, About and Services.', 'Pages', 'Confirmed', 'Pages: Home, About and Services'],
  [
    'Add a shopping cart if the owner agrees.',
    'Features',
    'Unclear',
    'Add a shopping cart if the owner agrees',
  ],
];
for (const [text, topic, status, quote] of cases)
  test(topic + ' ' + status + ' / ' + text, () => {
    const facts = extract(text);
    assert.ok(
      facts.some((f) => f.topic === topic && f.status === status && f.quote === quote),
      JSON.stringify(facts),
    );
    for (const f of facts) assert.equal(text.slice(f.start, f.start + f.quote.length), f.quote);
    if (status === 'Unclear') assert.ok(!report(facts, []).includes(quote));
    if (status === 'Excluded')
      assert.ok(!facts.some((f) => f.status === 'Confirmed' && quote.includes(f.quote)));
  });
const bakery = project('Bakery', examples[0].text);
test('Top three questions, hypothetical work isolated', () => {
  assert.deepEqual(selection(bakery).selected, ['Order confirmation', 'Form fields', 'Launch date']);
  const output = report(bakery.facts, []);
  assert.match(output, /Build the cake order form/);
  assert.doesNotMatch(
    output,
    /Stripe|Instant confirmation|Staff approval|ASAP|capacity|availability|Clarify pages/,
  );
});
test('Unverified proposal never appears in report', () => {
  const p = { ...bakery, notes: { Features: 'Use Stripe' } };
  assert.match(protectedReason(p, 'Features', 'Add Stripe'), /Conflicts/);
  for (const kind of ['full', 'brief', 'list'] as const)
    assert.doesNotMatch(report(p.facts, [], kind), /Stripe/);
});
test('Reply resolves the three primary gaps, preserving exclusions', () => {
  const revised = pending(bakery, examples[0].reply).reduce(update, bakery);
  assert.deepEqual(
    questions(revised.facts).map((q) => q.topic),
    ['Acceptance'],
  );
  assert.match(report(revised.facts, []), /15 January 2027/);
  assert.match(report(revised.facts, []), /No online payments/);
  assert.doesNotMatch(report(bakery.facts, []), /15 January/);
});
test('Conflicting clauses are never exported as active tasks', () => {
  const facts = extract('No payments. Add Stripe.');
  assert.ok(facts.some((f) => facts.some((g) => clashes(g, f))));
  assert.equal(reviewed(facts).length, 0);
  assert.doesNotMatch(report(facts, []), /Stripe/);
});
test('Source guard expands negations and ignores invented text', () => {
  const text = 'No online payments. We need a website.';
  assert.equal(
    evidence(text, { topic: 'Features', quote: 'online payments' }, 'Manual')?.status,
    'Excluded',
  );
  const verified = verify(text, {
    items: [
      { topic: 'Features', quote: 'online payments' },
      { topic: 'Payments', quote: 'Stripe' },
    ],
  });
  assert.deepEqual(
    verified.map((f) => f.quote),
    ['No online payments'],
  );
  assert.throws(() => verify(text, { items: [{ topic: 'Invalid', quote: 'website' }] }));
});
test('Ambiguous AI offsets are rejected', () => {
  assert.deepEqual(
    verify('No payments. Add payments.', { items: [{ topic: 'Payments', quote: 'payments' }] }),
    [],
  );
});
test('Staff approval and no automated reservations are compatible', () => {
  assert.equal(reviewed(extract(examples[1].text)).length, 3);
});
test('Edited wording must preserve the source', () => {
  const f = bakery.facts.find((f) => f.topic === 'Deliverable')!;
  assert.match(report([{ ...f, wording: wordings(f)[1] }], []), /Build the “cake order form”/);
  assert.doesNotMatch(
    report([{ ...f, wording: 'Add automatic reservations' }], []),
    /automatic reservations/,
  );
});
test('Manual and Gemini evidence cannot make an impossible date confirmed', () => {
  const text = 'Launch by 31 February 2027.';
  for (const origin of ['Manual', 'Gemini'] as const)
    assert.equal(
      evidence(text, { topic: 'Launch date', quote: '31 February 2027' }, origin)?.status,
      'Unclear',
    );
});
test('A conditional client answer stays out of deliverables', () => {
  const suggestions = pending(bakery, 'Maybe add Stripe later.');
  assert.equal(suggestions[0].status, 'Unclear');
  assert.doesNotMatch(report(bakery.facts.concat(suggestions), []), /Stripe/);
});

test('Client assets stay out of the build list, including a proposed Gemini deliverable', () => {
  const text = 'Create a registration form. We’ll supply the poster and photos. No card payments.';
  const facts = extract(text);
  assert.deepEqual(facts.filter(f => f.topic === 'Deliverable').map(f => f.quote), ['registration form']);
  assert.match(report(facts, [], 'list'), /Check the content handoff: “We’ll supply the poster and photos”/);
  assert.doesNotMatch(report(facts, [], 'list'), /Build the poster/);
  const proposed = verify(text, { items: [{ topic: 'Deliverable', quote: 'poster' }] });
  assert.equal(proposed[0]?.topic, 'Content owner');
  assert.equal(proposed[0]?.quote, 'We’ll supply the poster and photos');
});

test('Separate design work from supplied assets in the same sentence', () => {
  const text = 'We will send the brochure and photos for you to design a poster and logo.';
  const facts = extract(text);
  assert.deepEqual(facts.filter(f => f.topic === 'Deliverable').map(f => f.quote), ['poster', 'logo']);
  assert.ok(facts.some(f => f.topic === 'Content owner' && f.quote === 'We will send the brochure and photos'));
  assert.ok(extract('You must deliver a flyer.').some(f => f.topic === 'Deliverable'));
  assert.ok(extract('We might supply the poster.').every(f => f.status !== 'Confirmed'));
});

test('Reservation form by itself is not approval, but explicit staff approval is preserved', () => {
  assert.ok(!extract('Build a reservation form.').some(f => f.topic === 'Order confirmation'));
  const facts = extract('Build a reservation form with staff approval.');
  assert.ok(facts.some(f => f.topic === 'Order confirmation' && f.status === 'Confirmed'));
});

test('Reusing an existing logo does not add logo design to a website project', () => {
  const facts = extract('Design a website using our existing logo.');
  assert.deepEqual(facts.filter(f => f.topic === 'Deliverable').map(f => f.quote), ['website']);
});
