import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project, pending, update, compare } from '../src/review';
import { report } from '../src/engine';
const form = project('Form', 'Build a registration form. Collect name and email.');
test('additional fields do not replace prior requirements', () => {
  const [f] = pending(form, 'Also collect phone number.');
  assert.deepEqual(compare(form, f).removed, []);
  const next = update(form, f);
  assert.match(report(next.facts, []), /name and email[\s\S]*phone number/);
});
test('correction offers only the replacement and requires confirmation', () => {
  const p = project('Site', 'Build a website. Launch by 10 May 2027.');
  const changes = pending(p, 'Actually launch by 15 May 2027, not 10 May 2027.');
  assert.equal(changes.length, 1);
  const [f] = changes;
  assert.equal(f.quote, '15 May 2027');
  assert.equal(f.status, 'Confirmed');
  assert.ok(compare(p, f).conflicts);
  const next = update(p, f);
  assert.doesNotMatch(report(next.facts, []), /10 May/);
});

import { extract, questions, readiness, reviewed, evidence, key } from '../src/engine';
import { selection } from '../src/review';
import { examples } from '../src/examples';
import { snapshot, restore } from '../src/backup';
import { handoffText, clientScope } from '../src/handoff';
test('client brief asks concrete questions and updates only from accepted evidence', () => {
  const bakery = examples[0];
  const p = project(bakery.name, bakery.text);
  p.notes['Launch date'] = 'PRIVATE 4 March';
  const initial = clientScope(p);
  assert.equal(initial.resolved, 1);
  assert.equal(initial.open.length, 4);
  assert.match(initial.open.find((q) => q.topic === 'Launch date')!.text, /ASAP/);
  assert.deepEqual(initial.excluded, ['No online payments']);
  assert.doesNotMatch(JSON.stringify(initial), /PRIVATE/);
  const revised = pending(p, bakery.reply).reduce(update, p);
  revised.checked = [key(revised.facts[0])];
  const after = clientScope(revised);
  assert.equal(after.resolved, 4);
  assert.equal(after.total, 5);
  assert.deepEqual(
    after.open.map((q) => q.topic),
    ['Acceptance criteria'],
  );
  assert.equal(after.tasks.filter((t) => t.done).length, 1);
  assert.match(handoffText(revised), /15 January 2027/);
  assert.doesNotMatch(handoffText(revised), /ASAP|PRIVATE/);
});
test('a labelled client field appears once and preserves its original evidence', () => {
  const p = project('Homepage', 'Build a website. Pages: Home, About and Contact.');
  assert.equal(clientScope(p).agreed.find((x) => x.topic === 'Pages')?.value, 'Home, About and Contact');
  assert.equal(p.facts.find((x) => x.topic === 'Pages')?.quote, 'Pages: Home, About and Contact');
});
for (const x of examples) {
  const original = project(x.name, x.text);
  const p = pending(original, x.reply).reduce(update, original);
  test(x.name + ' verified snapshot', () => {
    const qs = selection(p);
    p.notes.Other = 'PRIVATE_CANARY';
    p.checked = reviewed(p.facts).map(key);
    const restored = restore(snapshot(p, qs));
    assert.deepEqual(restored.p, p);
    assert.deepEqual(restored.qs, qs);
  });
  test(x.name + ' no private content in handoff', () => {
    for (const markdown of [true, false]) {
      const out = handoffText(
        { ...p, notes: { Other: 'PRIVATE_CANARY' }, log: ['PRIVATE_CANARY'] },
        markdown,
      );
      assert.doesNotMatch(out, /PRIVATE_CANARY/);
      assert.match(out, /Client confirmation/);
      assert.match(out, /Acceptance criteria/);
    }
  });
  test(x.name + ' readiness tracks the same decisions as review', () => {
    const r = readiness(p.facts);
    assert.equal(r.resolved.length + r.open.length, r.decisions.length);
    assert.ok(r.open.every((q) => !r.resolved.includes(q.topic)));
    assert.ok(r.percent > readiness(original.facts).percent);
  });
}
for (const [title, patch] of Object.entries({
  'bad version': { version: 2 },
  'missing project': { project: null },
  'unrecognised data': { unexpected: true },
  'bad question order': { questions: { order: [], selected: [], edits: {} } },
  'unknown fields': { project: { ...form, hacked: true } },
  'altered evidence': { project: { ...form, facts: [{ ...form.facts[0], quote: 'other' }] } },
  'incorrect offsets': { project: { ...form, facts: [{ ...form.facts[0], start: 0 }] } },
  'changed source': { project: { ...form, message: 'Other' } },
  'unverified wording': { project: { ...form, facts: [{ ...form.facts[0], wording: 'Add Stripe' }] } },
  'contradictory status': { project: { ...form, facts: [{ ...form.facts[0], status: 'Excluded' }] } },
  'invalid topic': { project: { ...form, facts: [{ ...form.facts[0], topic: 'invalid' }] } },
  'stale checklist items': { project: { ...form, checked: ['forged'] } },
  'duplicated findings': { project: { ...form, facts: [...form.facts, form.facts[0]] } },
})) {
  test('reject backup with ' + title, () =>
    assert.throws(() =>
      restore(JSON.stringify({ ...JSON.parse(snapshot(form, selection(form))), ...patch })),
    ),
  );
}
for (const [input, expected] of [
  ['Design a logo. No website.', 'Design'],
  ['Build a mobile app.', 'App'],
  ['Build a sales dashboard.', 'Dashboard'],
  ['A chatbot for parents.', 'Chatbot'],
  ['Create a storefront.', 'Store'],
  ['New registration form.', 'Form'],
  ['Build a website.', 'Website'],
]) {
  test('project profile ' + expected, () => assert.equal(readiness(extract(input)).kind, expected));
}
for (const reply of [
  'Maybe launch on 12 June 2027, not 10 June 2027',
  'Launch on 12 June 2027, not 10 June 2027?',
  'Deadline 12 June 2027 or 10 June 2027',
  'Deadline 12 June 2027 instead of 10 June 2027 if approved',
]) {
  test('provider cannot force a tentative date: ' + reply, () => {
    for (const quote of ['12 June 2027', '10 June 2027']) {
      assert.equal(evidence(reply, { topic: 'Launch date', quote }, 'Gemini')?.status, 'Unclear');
    }
  });
}
test('complete form reaches 100% with explicit acceptance', () => {
  const p = project('Orders', examples[0].text);
  const next = pending(p, examples[0].reply + ' Done when the owner approves.').reduce(update, p);
  assert.equal(readiness(next.facts).percent, 100);
  assert.equal(questions(next.facts).length, 0);
});
test('partial field removal preserves source span and clears prior check', () => {
  const next = update({ ...form, checked: [key(form.facts[1])] }, pending(form, 'Remove email.')[0]);
  assert.ok(
    next.facts.some((f) => f.quote === 'name' && f.source.slice(f.start, f.start + 4) === 'name'),
  );
  assert.deepEqual(next.checked, []);
  assert.deepEqual(restore(snapshot(next, selection(next))).p, JSON.parse(JSON.stringify(next)));
});
test('disputed features outrank routine questions even when other features remain', () => {
  const [first] = questions(extract('Build a website. Include search. Add login. No login.'));
  assert.equal(first.impact, 'Conflict');
});
test('rejected date stays out of the client document', () => {
  const msg = 'Launch by 20 May 2027, not 12 May 2027.';
  assert.equal(
    evidence(msg, { topic: 'Launch date', quote: '12 May 2027' }, 'Gemini')?.status,
    'Unclear',
  );
  assert.doesNotMatch(handoffText(project('Site', msg)), /12 May/);
});
test('ordering cakes is an action even without the word form', () => {
  const facts = extract(
    'Build a modern bakery website ASAP. Customers should order cakes. No online payments.',
  );
  assert.ok(
    reviewed(facts).some((f) => f.topic === 'Features' && f.quote === 'Customers should order cakes'),
  );
  assert.ok(!questions(facts).some((q) => q.topic === 'Features'));
});

test('content handoff does not promise a user upload feature', () => {
  const result = extract('Client will upload product photos.');
  assert.deepEqual(
    result.map((f) => f.topic),
    ['Content owner'],
  );
});
test('restoring an edited question keeps it private in the client handoff', () => {
  const qs = selection(form);
  qs.edits[qs.order[0]] = 'Should we collect deposits?';
  qs.order.reverse();
  const restored = restore(snapshot(form, qs));
  assert.deepEqual(restored.qs, qs);
  assert.doesNotMatch(handoffText(restored.p), /deposits/);
});
