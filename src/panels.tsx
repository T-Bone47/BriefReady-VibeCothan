import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Download,
  FolderOpen,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { type Fact, type Topic, readiness, key, checklist } from './engine';
import { type Project, type Selection, compare } from './review';
import { storageKey, maxBackup, download, snapshot, restore } from './backup';

export function Meter({ p, open }: { p: Project; open: () => void }) {
  const { resolved, decisions, percent } = readiness(p.facts);
  return (
    <button
      className="meter"
      aria-label="Scope readiness"
      aria-describedby="meter-details"
      onClick={open}
    >
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="14" />
        <circle cx="18" cy="18" r="14" pathLength={100} strokeDasharray={percent + ' 100'} />
      </svg>
      <small className="sr-only" id="meter-details">
        {resolved.length} of {decisions.length} decisions resolved. Review remaining questions.
      </small>
      <span>
        {resolved.length}/{decisions.length} <span>resolved</span>
      </span>
      <ChevronRight />
    </button>
  );
}
export function Breakdown({ p, ask }: { p: Project; ask: (t: Topic) => void }) {
  const { percent, resolved, open, blockers, kind, decisions } = readiness(p.facts);
  return (
    <>
      <div className="scope-score">
        <p className="score">
          {percent}% <small>{kind} scope</small>
        </p>
        <progress value={resolved.length} max={decisions.length} aria-label="Decisions resolved" />
        <strong>
          {resolved.length} of {decisions.length} decisions resolved
        </strong>
      </div>
      <p>
        {blockers.length
          ? 'Clarify ' +
            blockers.length +
            ' key decision' +
            (blockers.length > 1 ? 's' : '') +
            ' before estimating.'
          : open.length
            ? 'A provisional estimate is possible. Settle the remaining details before sign-off.'
            : 'All tracked decisions are settled. Review the brief with your client.'}
      </p>
      <small>Each required topic counts once. Extra questions count until you resolve them.</small>
      {!!open.length && <h3>Open questions · {open.length}</h3>}
      {open.map((q) => (
        <button key={q.topic} className="decision" onClick={() => ask(q.topic)}>
          <span>
            <strong>{q.topic}</strong>
            {blockers.includes(q) && <em>Priority</em>}
            <small>{q.text}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
      {!!resolved.length && <h3>Resolved · {resolved.length}</h3>}
      {resolved.map((t) => (
        <div className="decision" key={t}>
          <Check />
          {t}
        </div>
      ))}
    </>
  );
}
export function Change({
  p,
  f,
  delta,
}: {
  p: Project;
  f: Fact;
  delta: ReturnType<typeof compare>;
}) {
  const { after, added, conflicts } = delta;
  if (f.status === 'Unclear') return null;
  const rows = (facts: Fact[]) =>
    facts
      .filter((x) => x.topic === f.topic)
      .map((x) => (
        <p key={key(x)} className={added.includes(x) ? 'fresh' : ''}>
          {x.status} · “{x.quote}”
        </p>
      ));
  const previous = rows(p.facts);
  return (
    <div className="comparison">
      <div className="quote-diff">
        <div>
          <small>Before</small>
          {previous.length ? previous : <p>No decision recorded</p>}
        </div>
        <div>
          <small>Proposed · {f.status}</small>
          <p>“{f.quote}”</p>
        </div>
      </div>
      <details className="change" open={conflicts}>
        <summary>Preview brief and checklist</summary>
        <div>
          <section>
            <small>After acceptance</small>
            {rows(after)}
            <small>Checklist</small>
            {added.map((item) => (
              <p key={key(item)}>{checklist(item)}</p>
            ))}
          </section>
        </div>
      </details>
    </div>
  );
}
export function Recovery({
  p,
  qs,
  resume,
}: {
  p: Project;
  qs: Selection;
  resume: (next: ReturnType<typeof restore>) => void;
}) {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<ReturnType<typeof restore>>();
  const [confirm, setConfirm] = useState<'overwrite' | 'delete'>();
  const [saved, save] = useState(() => {
    try {
      return !!localStorage.getItem(storageKey);
    } catch {
      return false;
    }
  });
  function act(action: 'save' | 'load' | 'delete' | 'file') {
    setConfirm(undefined);
    try {
      if (action === 'save') {
        localStorage.setItem(storageKey, snapshot(p, qs));
        save(true);
        setMessage('Saved on this device. Save again after any new changes.');
      }
      if (action === 'load') setPending(restore(localStorage.getItem(storageKey) ?? ''));
      if (action === 'delete') {
        localStorage.removeItem(storageKey);
        save(false);
        setMessage('Saved copy deleted. This tab stays open.');
      }
      if (action === 'file') {
        download(snapshot(p, qs), 'BriefReady-private.json', 'application/json');
        setMessage('Private backup downloaded. Keep it separate from client files.');
      }
    } catch {
      setMessage(
        'Could not complete this action. Check storage access and the backup size or format.',
      );
    }
  }
  return (
    <>
      <p>
        Save one snapshot in this browser or take a private backup. Includes source messages,
        question edits, checklist, notes and revision history. Undo resets on restore.
      </p>
      <small>
        Unencrypted. Anyone using this browser can open a saved copy. Only import files you trust.
        Limit 2 MB.
      </small>
      {pending ? (
        <>
          <h3>{pending.p.name}</h3>
          <p>{pending.p.message.slice(0, 140)}</p>
          <p>Replace this review? Unsaved changes in this tab will be lost.</p>
          <div className="bottom">
            <button onClick={() => setPending(undefined)}>Cancel</button>
            <button className="primary" onClick={() => resume(pending)}>
              Restore project
            </button>
          </div>
        </>
      ) : confirm ? (
        <>
          <p>
            {confirm === 'delete'
              ? 'Delete the saved copy from this device?'
              : 'Overwrite the previous snapshot with this review?'}
          </p>
          <div className="bottom">
            <button onClick={() => setConfirm(undefined)}>Cancel</button>
            <button
              className="primary"
              onClick={() => act(confirm === 'delete' ? 'delete' : 'save')}
            >
              {confirm === 'delete' ? 'Delete snapshot' : 'Overwrite snapshot'}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="storage">
            <button onClick={() => (saved ? setConfirm('overwrite') : act('save'))}>
              <Save />
              Save on device
            </button>
            {saved && (
              <>
                <button onClick={() => act('load')}>
                  <FolderOpen />
                  Open saved copy
                </button>
                <button onClick={() => setConfirm('delete')}>
                  <Trash2 />
                  Delete saved copy
                </button>
              </>
            )}
            <button onClick={() => act('file')}>
              <Download />
              Download private backup
            </button>
            <label>
              <Upload />
              Import backup
              <input
                aria-label="Import backup"
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (!file) return;
                  try {
                    if (file.size > maxBackup) throw Error();
                    setPending(restore(await file.text()));
                    setMessage('');
                  } catch {
                    setMessage('Invalid or unsupported backup. Your review is unchanged.');
                  }
                }}
              />
            </label>
          </div>
          <p role="status">{message}</p>
        </>
      )}
    </>
  );
}
export const guide = [
  [
    'Start with the request',
    'The bakery asks for an order form “ASAP” and rules out payments. Click a highlighted phrase to see its exact source.',
  ],
  [
    'Choose three questions',
    'Check how approval changes the work. Preview the selected questions before copying.',
  ],
  [
    'Review the reply',
    'Accept the sample answers individually. Expand Before & after to see what changes.',
  ],
  [
    'Check the handoff',
    'Look for the launch date and the payment exclusion. Confirm what is still open before exporting.',
  ],
];
export function Guide({
  index,
  next,
  exit,
}: {
  index: number;
  next: () => void;
  exit: () => void;
}) {
  return (
    <aside className="guide">
      <div>
        <small>Walkthrough · {index + 1} / 4</small>
        <strong>{guide[index][0]}</strong>
        <p>{guide[index][1]}</p>
      </div>
      <div className="cluster">
        <button onClick={exit}>Exit</button>
        <button className="link" onClick={next}>
          {['Choose questions', 'Try reply', 'See brief', 'Finish'][index]}
          <ArrowRight />
        </button>
      </div>
    </aside>
  );
}
