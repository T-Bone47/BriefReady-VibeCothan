import test from 'node:test';
import assert from 'node:assert/strict';
import { extract, questions, report, reviewed, evidence } from '../src/engine';
import { verify } from '../api/review';
import { examples } from '../src/examples';
import { project, pending, update } from '../src/review';
const timing = (message: string) => extract(message).filter((f) => f.topic === 'Launch date');
test('A form name alone cannot resolve the fields question', () => {
  const result = verify(examples[0].text, {
    items: [
      { topic: 'Form fields', quote: 'cake order form' },
      { topic: 'Deliverable', quote: 'form' },
    ],
  });
  assert.deepEqual(
    result.filter((f) => f.status === 'Confirmed').map((f) => [f.topic, f.quote]),
    [['Deliverable', 'cake order form']],
  );
  assert.ok(questions(result).some((q) => q.topic === 'Form fields'));
});
for (const phrase of [
  'ASAP',
  'as soon as possible',
  'within three weeks',
  'in 3 working days',
  'next Friday',
  'tomorrow',
  'end of the month',
  'EOD',
  'May 12',
  '05/06/27',
  'next week',
  'urgently',
]) {
  test('Keep the literal phrase open: ' + phrase, () => {
    const message = 'Build a website ' + phrase + '.';
    const f = timing(message);
    assert.deepEqual(
      f.map((x) => [x.quote, x.status]),
      [[phrase, 'Unclear']],
    );
    assert.equal(f[0].start, message.indexOf(phrase));
    assert.ok(
      questions(extract(message)).some((q) => q.topic === 'Launch date' && q.text.includes(phrase)),
    );
    assert.ok(!report(extract(message), []).includes(phrase));
  });
}
test('Provider omission is recovered once with original provenance', () => {
  const message = examples[0].text;
  const fallback = verify(message, { items: [] });
  assert.deepEqual(
    fallback.map((x) => [x.quote, x.origin, x.status]),
    [['ASAP', 'Original', 'Unclear']],
  );
  const wrong = { quote: 'ASAP', topic: 'Features' };
  const verified = verify(message, {
    items: [wrong, wrong, { quote: '1 March 2028', topic: 'Launch date' }],
  });
  assert.deepEqual(
    verified.map((x) => [x.quote, x.origin, x.status, x.topic]),
    [['ASAP', 'Gemini', 'Unclear', 'Launch date']],
  );
});
test('Speed and milestones cannot set the launch date', () => {
  assert.equal(timing('Pages should load quickly. Fast search results.').length, 0);
  for (const text of [
    'Event on 12 January 2027',
    'Payment due 12 January 2027',
    'Meeting on 12 January 2027',
    'Launch around 12 January 2027',
    'Launch before 12 January 2027',
  ]) {
    assert.equal(reviewed(timing(text)).length, 0);
    assert.equal(
      evidence(text, { topic: 'Launch date', quote: '12 January 2027' }, 'Gemini')?.status,
      'Unclear',
    );
  }
});
test('Calendar validation and hard upper bound', () => {
  assert.equal(timing('Launch by 29 Feb 2027')[0].status, 'Unclear');
  assert.equal(timing('No later than 29 Feb 2028')[0].status, 'Confirmed');
  assert.equal(timing('Go live July 3rd, 2027')[0].status, 'Confirmed');
  assert.equal(timing('Launch on 2027-13-02')[0].status, 'Unclear');
});
test('Equivalent dates agree, conflicting dates stay out of exports', () => {
  assert.equal(reviewed(timing('Launch 2027-05-01. Deadline May 1, 2027.')).length, 2);
  const conflict = timing('Launch 2027-05-01. Deadline 2 May 2027.');
  assert.equal(reviewed(conflict).length, 0);
  assert.equal(questions(conflict)[0].topic, 'Launch date');
  assert.doesNotMatch(report(conflict, []), /2027/);
});
test('Only a reviewed reply resolves a duration', () => {
  const p = project('Site', 'Create a website within three weeks.');
  assert.match(questions(p.facts).find((q) => q.topic === 'Launch date')!.text, /starts that period/);
  const next = update(p, pending(p, 'Launch by 18 June 2027.')[0]);
  assert.ok(!questions(next.facts).some((q) => q.topic === 'Launch date'));
  assert.match(report(next.facts, []), /18 June 2027/);
});
