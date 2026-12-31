import { type Fact, type Topic, clashes, extract, reviewed, questions, commit, key } from './engine';
export type Project = {
  name: string;
  message: string;
  facts: Fact[];
  checked: string[];
  notes: Partial<Record<Topic, string>>;
  log: string[];
};
export const project = (name: string, message: string): Project => ({
  name,
  message,
  facts: extract(message),
  notes: {},
  checked: [],
  log: [],
});
export type Selection = { order: Topic[]; selected: Topic[]; edits: Partial<Record<Topic, string>> };
export const selection = (p: Project): Selection => {
  const order = questions(p.facts).map((q) => q.topic);
  return { order, selected: order.slice(0, 3), edits: {} };
};
export function compare(p: Project, f: Fact) {
  const after = commit(p.facts, f);
  const removed = p.facts.filter((x) => !after.includes(x));
  const conflicts = removed.some(
    (x) =>
      clashes(f, x) ||
      (x.status === 'Confirmed' &&
        f.status === 'Confirmed' &&
        x.quote.toLowerCase() !== f.quote.toLowerCase()),
  );
  const added = after.filter((x) => !p.facts.includes(x));
  const change =
    f.status === 'Unclear'
      ? 'Clarify'
      : f.status === 'Excluded'
        ? 'Exclude'
        : conflicts
          ? 'Replace'
          : removed.some((x) => x.status === 'Unclear')
            ? 'Resolve'
            : 'Add';
  return { removed, conflicts, after, added, change };
}
export function update(p: Project, next: Fact): Project {
  const { after, removed } = compare(p, next);
  const active = reviewed(after);
  const notes = { ...p.notes };
  if (notes[next.topic] === next.quote) delete notes[next.topic];
  return {
    ...p,
    facts: after,
    notes,
    checked: p.checked.filter((id) => active.some((f) => key(f) === id)),
    log: [
      next.topic +
        ' • ' +
        (removed.length ? removed.map((f) => '“' + f.quote + '”').join(', ') + ' → ' : '') +
        '“' +
        next.quote +
        '” (' +
        next.origin +
        ')',
      ...p.log,
    ],
  };
}
export function fallbackTopic(text: string): Topic {
  if (/payment|stripe|checkout|paypal/i.test(text)) return 'Payments';
  if (/date|launch|week|month|due/i.test(text)) return 'Launch date';
  return 'Other';
}
export function pending(p: Project, text: string) {
  const facts = extract(text, 'Reply');
  return facts.filter((f) => !p.facts.some((x) => key(x) === key(f)));
}
export function protectedReason(p: Project, topic: Topic, value: string) {
  const facts = extract(value);
  const blocked = p.facts.find(
    (f) =>
      f.status === 'Excluded' &&
      (facts.some((x) => clashes(x, f)) ||
        topic === f.topic ||
        (fallbackTopic(value) === f.topic && f.topic !== 'Other')),
  );
  return blocked
    ? 'Conflicts with “' + blocked.quote + '”. Only a reviewed client reply can change this exclusion.'
    : 'An edit is a proposal until it has a client quote. Use Add evidence or review a reply to confirm it.';
}
