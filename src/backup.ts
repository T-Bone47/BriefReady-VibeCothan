import { z } from 'zod';
import { topics, evidence, key, wordings, reviewed, questions } from './engine';
import type { Project, Selection } from './review';
export const storageKey = 'scope-signal.private.v1';
export const maxBackup = 2_000_000;
const topic = z.enum(topics);
const text = z.string().min(1).max(4000);
const fact = z.strictObject({
  topic,
  source: text,
  quote: text,
  start: z.number().int().nonnegative().max(3999),
  origin: z.enum(['Original', 'Reply', 'Manual', 'Gemini']),
  status: z.enum(['Confirmed', 'Unclear', 'Excluded']),
  wording: z.string().max(4200).optional(),
});
const schema = z.strictObject({
  version: z.literal(1),
  project: z.strictObject({
    name: z.string().min(1).max(70),
    message: text,
    facts: z.array(fact).max(1000),
    checked: z.array(z.string().max(8200)).max(1000),
    notes: z.partialRecord(topic, z.string().max(4200)),
    log: z.array(z.string().max(32000)).max(2000),
  }),
  questions: z.strictObject({
    order: z.array(topic).max(topics.length),
    selected: z.array(topic).max(3),
    edits: z.partialRecord(topic, z.string().max(400)),
  }),
});
export function restore(raw: string) {
  if (new Blob([raw]).size > maxBackup) throw new Error('Oversized file');
  const { project: p, questions: qs } = schema.parse(JSON.parse(raw));
  const ids = new Set<string>();
  for (const f of p.facts) {
    const verified = evidence(f.source, f, f.origin, f.start);
    if (
      !verified ||
      key(verified) !== key(f) ||
      ids.has(key(f)) ||
      (f.wording !== undefined && !wordings(f).includes(f.wording)) ||
      (['Original', 'Gemini'].includes(f.origin) && f.source !== p.message)
    )
      throw new Error('Invalid evidence');
    ids.add(key(f));
  }
  const open = questions(p.facts).map((q) => q.topic);
  const active = new Set(reviewed(p.facts).map(key));
  if (
    p.checked.some((id) => !active.has(id)) ||
    qs.order.length !== open.length ||
    open.some((t) => !qs.order.includes(t)) ||
    new Set(qs.selected).size !== qs.selected.length ||
    qs.selected.some((t) => !open.includes(t))
  )
    throw new Error('Invalid selection');
  return { p, qs };
}
export function snapshot(p: Project, qs: Selection) {
  const raw = JSON.stringify({
    version: 1,
    project: { ...p, checked: p.checked.filter((id) => p.facts.some((f) => key(f) === id)) },
    questions: qs,
  });
  restore(raw);
  return raw;
}
export function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
