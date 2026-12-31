import { reviewed, display, readiness, checklist, key, type Fact } from './engine';
import type { Project } from './review';

// The row label already identifies the field. Keep the source fact intact.
function fieldValue(f: Fact) {
  const text = display(f);
  const prefix = f.topic.toLowerCase() + ':';
  return text.toLowerCase().startsWith(prefix) ? text.slice(prefix.length).trim() || text : text;
}

export function clientScope(p: Project) {
  const active = reviewed(p.facts);
  const { open, decisions, resolved } = readiness(p.facts);
  const agreed = active
    .filter((f) => f.status === 'Confirmed' && f.topic !== 'Acceptance')
    .map((f) => ({ topic: f.topic, value: fieldValue(f) }));
  const excluded = active.filter((f) => f.status === 'Excluded').map(display);
  const acceptance = active
    .filter((f) => f.status === 'Confirmed' && f.topic === 'Acceptance')
    .map(display);
  return {
    agreed,
    excluded,
    acceptance,
    total: decisions.length,
    resolved: resolved.length,
    open: open.map(({ topic, text }) => ({
      topic: topic === 'Acceptance' ? 'Acceptance criteria' : topic,
      text,
    })),
    tasks: active.map((f) => ({
      done: p.checked.includes(key(f)),
      text:
        f.status === 'Confirmed' && f.quote.toLowerCase().startsWith(f.topic.toLowerCase() + ':')
          ? 'Verify “' + f.quote + '”'
          : checklist(f),
    })),
    confirmation: open.length
      ? 'Please confirm the scope and exclusions above or list corrections. Open decisions remain unapproved.'
      : 'Please confirm the scope and exclusions, or note corrections below.',
  };
}
export function handoff(p: Project) {
  const { agreed, excluded, acceptance, open, tasks, confirmation } = clientScope(p);
  return [
    {
      name: 'Agreed work',
      items: agreed.map((f) => f.topic + ' — ' + f.value),
      empty: 'To be confirmed',
    },
    {
      name: 'Excluded from scope',
      items: excluded,
      empty: 'No explicit exclusions recorded.',
    },
    { name: 'Acceptance criteria', items: acceptance, empty: 'See open decisions.' },
    {
      name: 'Open decisions',
      items: open.map((q) => q.topic + ' — ' + q.text),
      empty: 'No open questions in this review.',
    },
    {
      name: 'Delivery checklist',
      items: tasks.map(({ done, text }) => (done ? '[x] ' : '[ ] ') + text),
      empty: 'No confirmed work yet.',
    },
    {
      name: 'Client confirmation',
      items: [
        confirmation,
        'Name ____________________      Date ______________',
        'Corrections _________________________________________',
      ],
      empty: '',
    },
  ];
}
export function handoffText(p: Project, markdown = false) {
  const esc = (s: string) =>
    markdown ? s.replace(/[\\`*_{}[\]<>|#~]/g, '\\$&').replace(/\n/g, ' ') : s;
  const parts = handoff(p).map(
    ({ name, items, empty }) =>
      (markdown ? '## ' : '') +
      name +
      '\n\n' +
      (items
        .map((x) => '- ' + (name === 'Delivery checklist' ? x.slice(0, 4) + esc(x.slice(4)) : esc(x)))
        .join('\n') || empty),
  );
  return [(markdown ? '# ' : '') + esc(p.name) + ' — Project brief', ...parts].join('\n\n');
}
