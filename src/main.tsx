import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  PlayCircle,
  DraftingCompass,
  Image as Landscape,
  Search,
  Keyboard,
  CircleDashed,
  Ban,
  ArrowRight,
  Croissant,
  Scissors,
  CalendarDays,
  PanelsTopLeft,
  Palette,
  ChartColumn,
  ClipboardList,
  ArrowUp,
  ArrowDown,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Plus,
  X,
  Pencil,
  ShieldCheck,
  MessageSquareReply,
  Undo2,
  Download,
  LockKeyhole,
  ScanText,
  Clock3,
  Trash2,
  CircleHelp,
  Highlighter,
  Eye,
  FileText,
  MessagesSquare,
  ClipboardCheck,
  Mail,
  ListChecks,
  LoaderCircle,
  FolderOpen,
} from 'lucide-react';
import {
  type Fact,
  type Topic,
  topics,
  questions,
  readiness,
  extract,
  key,
  evidence,
  report,
  reviewed,
  clashes,
  checklist,
  display,
  wordings,
} from './engine';
import {
  type Project,
  project,
  selection,
  update,
  compare,
  pending,
  protectedReason,
} from './review';
import { examples } from './examples';
import { Meter, Breakdown, Recovery, Change, Guide } from './panels';
import { ClientDocument } from './ClientDocument';
import { PdfControls } from './PdfControls';
import { projectName } from './projectName';
import { download } from './backup';
import { handoffText } from './handoff';
import './style.css';
import './scope.css';
import './workspace.css';
import './studio.css';
import './document.css';
import './interaction.css';
import { Appearance, DeskLamp, useAppearance } from './Appearance';
import './desk.css';
import { Proof, ReplyPreview, Trace } from './studio';
import { QuickActions } from './actions';

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="line">
          <h2 id="modal-title">{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
const exampleIcons = [
  Croissant,
  Scissors,
  CalendarDays,
  PanelsTopLeft,
  Palette,
  ChartColumn,
  ClipboardList,
];
const steps = ['Review', 'Questions', 'Brief'] as const;
type Step = (typeof steps)[number];
type Dialog =
  | 'appearance'
  | 'proof'
  | 'actions'
  | 'request'
  | 'reply'
  | 'source'
  | 'edit'
  | 'history'
  | 'ai'
  | 'help'
  | 'preview'
  | 'samples'
  | 'export'
  | 'recovery'
  | 'readiness'
  | 'handoff';
type CopyFn = (text: string, label: string) => void;
const groups = ['Confirmed', 'Unclear', 'Missing', 'Excluded'] as const;
function Mark({ status }: { status: (typeof groups)[number] }) {
  return (
    <span aria-hidden className={'mark ' + status}>
      {status === 'Confirmed' ? (
        <Check size={16} strokeWidth={3} />
      ) : status === 'Unclear' ? (
        <CircleHelp />
      ) : status === 'Excluded' ? (
        <Ban />
      ) : (
        <CircleDashed />
      )}
    </span>
  );
}
function Source({
  message,
  facts,
  focus,
  inspect,
  hover,
}: {
  message: string;
  facts: Fact[];
  focus?: Fact;
  inspect: (f: Fact, trigger: HTMLElement) => void;
  hover: (f?: Fact) => void;
}) {
  let at = 0;
  const spans: React.ReactNode[] = [];
  for (const f of facts
    .filter((f) => f.source === message)
    .sort((a, b) => a.start - b.start || b.quote.length - a.quote.length)) {
    if (f.start < at) continue;
    const end = f.start + f.quote.length;
    const punctuation = message.slice(end).match(/^[.,;:!?]+/)?.[0] ?? '';
    spans.push(
      message.slice(at, f.start),
      <span
        key={key(f)}
        data-phrase={f.quote.length <= 20 && !f.quote.includes('\n') ? 'short' : undefined}
      >
        <mark
          data-active={focus === f}
          className={f.status}
          role="button"
          tabIndex={0}
          aria-label={f.topic + ' evidence: ' + f.quote}
          onMouseEnter={() => hover(f)}
          onMouseLeave={() => hover()}
          onFocus={() => hover(f)}
          onBlur={() => hover()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inspect(f, e.currentTarget);
            }
          }}
          onClick={(e) => {
            if (!window.getSelection()?.toString()) inspect(f, e.currentTarget);
          }}
        >
          {f.quote}
        </mark>
        {punctuation}
      </span>,
    );
    at = end + punctuation.length;
  }
  return (
    <p className={message.length > 180 ? 'source long' : 'source'} id="original">
      {spans}
      {message.slice(at)}
    </p>
  );
}
function Review({
  p,
  inspect,
  focus,
  ask,
  hover,
  lit,
}: {
  p: Project;
  inspect: (f: Fact, trigger: HTMLElement) => void;
  focus?: Fact;
  ask: (t: Topic) => void;
  hover: (f?: Fact) => void;
  lit?: Fact;
}) {
  const [folded, fold] = useState<string[]>([]);
  useEffect(() => {
    if (!focus) return;
    const group = p.facts.some((g) => clashes(g, focus)) ? 'Unclear' : focus.status;
    fold((old) => (old.includes(group) ? old.filter((t) => t !== group) : old));
  }, [focus, p.facts]);
  const active = reviewed(p.facts);
  const qs = questions(p.facts);
  const conflict = (f: Fact) => p.facts.some((g) => g !== f && clashes(g, f));
  return (
    <div className="groups">
      {groups.map((group) => {
        const items = p.facts.filter((f) =>
          group === 'Unclear'
            ? f.status === 'Unclear' || conflict(f)
            : active.includes(f) && f.status === group,
        );
        const missing =
          group === 'Missing' ? qs.filter((q) => !p.facts.some((f) => f.topic === q.topic)) : [];
        if (!items.length && !missing.length) return null;
        const closed = folded.includes(group);
        return (
          <section key={group} className="group" data-status={group}>
            <h3>
              <button
                className="group-title"
                aria-expanded={!closed}
                onClick={() =>
                  fold(closed ? folded.filter((s) => s !== group) : [...folded, group])
                }
              >
                <Mark status={group} />
                {group}
                <span className="count">{items.length + missing.length}</span>
                <ChevronDown />
              </button>
            </h3>
            <div hidden={closed} className="entries">
              {items.map((f) => (
                <button
                  key={key(f)}
                  className="finding"
                  id={'finding-' + p.facts.indexOf(f)}
                  aria-pressed={f === focus}
                  data-lit={lit === f}
                  onMouseEnter={() => hover(f)}
                  onMouseLeave={() => hover()}
                  onFocus={() => hover(f)}
                  onBlur={() => hover()}
                  onClick={(e) => inspect(f, e.currentTarget)}
                >
                  <span>{group === 'Unclear' ? '“' + f.quote + '”' : f.quote}</span>
                  <small className="topic">{conflict(f) ? 'Conflict' : f.topic}</small>
                  <ChevronRight size={17} />
                </button>
              ))}
              {missing.map((q) => (
                <button key={q.topic} className="finding missingRow" onClick={() => ask(q.topic)}>
                  <span>
                    {q.topic === 'Order confirmation'
                      ? q.text.startsWith('Who receives')
                        ? 'Who receives submissions?'
                        : q.text.includes('reserve a cake')
                          ? 'Who confirms the order?'
                          : 'How are submissions confirmed?'
                      : q.topic === 'Acceptance'
                        ? 'What counts as done?'
                        : q.text}
                  </span>
                  <small className="topic">{q.topic}</small>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
function ReviewProgress({
  p,
  previous,
  topic,
  undo,
}: {
  p: Project;
  previous?: Project;
  topic?: Topic;
  undo: () => void;
}) {
  const now = readiness(p.facts);
  const before = previous && readiness(previous.facts);
  const tasks = reviewed(p.facts).length;
  return (
    <section className="review-progress" aria-label="Review progress">
      <div role="status" aria-atomic="true">
        <strong>
          {before && before.percent !== now.percent && <span>{before.percent}% → </span>}
          {now.percent}% ready
        </strong>
        <small>
          {now.open.length} open · {tasks} checklist {tasks === 1 ? 'item' : 'items'}
        </small>
        {topic && (
          <span className="accepted-label" key={p.log.length}>
            <Check />
            {topic} updated
          </span>
        )}
      </div>
      {previous && (
        <button className="link" onClick={undo}>
          <Undo2 />
          Undo
        </button>
      )}
      <progress aria-label="Scope readiness" value={now.percent} max={100} />
    </section>
  );
}
function CandidateRow({
  p,
  f,
  accept,
  ignore,
}: {
  p: Project;
  f: Fact;
  accept: () => void;
  ignore: () => void;
}) {
  const delta = compare(p, f);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setConfirm(false), [p]);
  const before = readiness(p.facts);
  const after = readiness(delta.after);
  return (
    <div className="candidate" tabIndex={-1} aria-label={f.topic} role="group">
      <div className="line">
        <b>{f.topic}</b>
        {f.status !== 'Unclear' && after.percent !== before.percent && (
          <span className="dim">If accepted · {after.percent}% ready</span>
        )}
      </div>
      {f.status === 'Unclear' && <p>“{f.quote}”</p>}
      <Change p={p} f={f} delta={delta} />
      {delta.conflicts && (
        <p className="alert">This changes a previous agreement. Check both versions first.</p>
      )}
      {f.status === 'Unclear' && <small>Still unclear. Ask for a direct answer.</small>}
      <div className="cluster">
        {f.status !== 'Unclear' && (
          <button
            className="secondary"
            onClick={() => {
              if (delta.conflicts && !confirm) {
                setConfirm(true);
                return;
              }
              accept();
            }}
          >
            {delta.conflicts ? (confirm ? 'Confirm replacement' : 'Review conflict') : 'Accept'}
          </button>
        )}
        <button className="link" onClick={ignore}>
          Skip
        </button>
      </div>
      {confirm && (
        <p className="alert">
          Confirm only if the client explicitly replaced the earlier decision.
        </p>
      )}
    </div>
  );
}
function writeFile(p: Project) {
  download(handoffText(p, true), 'BriefReady.md', 'text/markdown');
}
function Deliver({
  hover,
  p,
  edit,
  inspect,
  toggle,
  ask,
  copy,
  copied,
}: {
  p: Project;
  edit: (t: Topic, f?: Fact) => void;
  inspect: (f: Fact, trigger: HTMLElement) => void;
  hover: (f?: Fact) => void;
  toggle: (id: string) => void;
  ask: (t: Topic) => void;
  copy: CopyFn;
  copied: boolean;
}) {
  const active = reviewed(p.facts);
  const qs = questions(p.facts);
  const done = active.filter((f) => p.checked.includes(key(f))).length;
  return (
    <div className="deliver">
      {(['Confirmed', 'Excluded'] as const).map((s) => {
        const rows = active.filter((f) => f.status === s);
        return (
          rows.length > 0 && (
            <section key={s}>
              <h3>{s === 'Excluded' ? 'Excluded from scope' : 'Agreed work'}</h3>
              {rows.map((f) => (
                <div className="line record" key={key(f)}>
                  <button
                    className="read"
                    onMouseEnter={() => hover(f)}
                    onMouseLeave={() => hover()}
                    onFocus={() => hover(f)}
                    onBlur={() => hover()}
                    onClick={(e) => inspect(f, e.currentTarget)}
                  >
                    <small>{f.topic}</small>
                    {display(f)}
                  </button>
                  <button
                    className="icon"
                    aria-label={'Edit ' + f.topic}
                    onClick={() => edit(f.topic, f)}
                  >
                    <Pencil />
                  </button>
                </div>
              ))}
            </section>
          )
        );
      })}
      {qs.length > 0 && (
        <section>
          <h3>To be confirmed</h3>
          {qs.map((q) => (
            <div className="line record" key={q.topic}>
              <button className="link" onClick={() => ask(q.topic)}>
                {q.topic}
              </button>
              <button
                className="icon"
                aria-label={'Suggest ' + q.topic}
                onClick={() => edit(q.topic)}
              >
                <Plus />
              </button>
            </div>
          ))}
        </section>
      )}
      {Object.entries(p.notes).length > 0 && (
        <section className="private">
          <h3>Private proposals</h3>
          <small>Kept out of all client exports.</small>
          {Object.entries(p.notes).map(([t, v]) => (
            <button key={t} className="read" onClick={() => edit(t as Topic)}>
              <b>{t}</b> {v}
            </button>
          ))}
        </section>
      )}
      <section>
        <div className="line">
          <h3>Delivery checklist</h3>
          <small>
            {done} of {active.length} checked
          </small>
        </div>
        {!!active.length && (
          <progress aria-label="Delivery checklist progress" max={active.length} value={done} />
        )}
        {active.length === 0 ? (
          <p>Confirm work before creating tasks.</p>
        ) : (
          active.map((f) => (
            <label className="check" key={key(f)}>
              <input
                type="checkbox"
                checked={p.checked.includes(key(f))}
                onChange={() => toggle(key(f))}
              />
              <span>{checklist(f)}</span>
            </label>
          ))
        )}
        {active.length > 0 && (
          <button
            className="link"
            aria-label="Copy checklist"
            onClick={() => copy(report(p.facts, p.checked, 'list'), 'Checklist')}
          >
            {copied ? (
              <>
                <Check />
                Copied
              </>
            ) : (
              <>
                <Copy />
                Copy checklist
              </>
            )}
          </button>
        )}
      </section>
    </div>
  );
}
function App() {
  const appearance = useAppearance();
  const { desk, blueprint, focus: concentrating } = appearance.preferences;
  const [paper, setPaper] = useState<import('./downloadBrief').Paper>('A4');
  const [highlighted, showHighlights] = useState(true);
  const [p, set] = useState(() => project(examples[0].name, examples[0].text));
  const pdfControls = <PdfControls title={p.name} paper={paper} setPaper={setPaper} />;
  const [tour, setTour] = useState<number>();
  const [back, remember] = useState<Project[]>([]);
  const [tab, step] = useState<Step>('Review');
  const [modal, show] = useState<Dialog>();
  const [focus, select] = useState<Fact>();
  const [lit, hover] = useState<Fact>();
  const [topic, setTopic] = useState<Topic>('Other');
  const [draft, type] = useState('');
  const [title, name] = useState('');
  const [suggested, suggest] = useState('');
  useEffect(() => {
    if (modal !== 'request' || title.trim() || !draft.trim()) {
      suggest('');
      return;
    }
    const timer = setTimeout(() => suggest(projectName(extract(draft.trim()))), 220);
    return () => clearTimeout(timer);
  }, [modal, title, draft]);
  const [qs, choose] = useState(() => selection(p));
  const [expanded, expand] = useState<Topic>();
  const [review, setReview] = useState<Fact[] | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; undo: boolean }>();
  const notice = feedback?.text;
  function say(text: string, undo = false) {
    setFeedback({ text, undo });
  }
  const [accepted, setAccepted] = useState<{
    fact: Fact;
    index: number;
    prior: Project;
    selection: typeof qs;
  }>();
  const [error, warn] = useState('');
  const [busy, loading] = useState(false);
  const [offset, locate] = useState(-1);
  const [selectedText, highlight] = useState('');
  const [replacement, replace] = useState<Project>();
  const [sourceMsg, setSource] = useState('');
  const [stateAI, setAI] = useState('Local analysis');
  const cancel = useRef<AbortController>();
  const evidenceOrigin = useRef<{ trigger: HTMLElement; top: number }>();
  const all = questions(p.facts);
  const changed = !!(
    qs.order.some((t, i) => t !== all[i]?.topic) ||
    qs.selected.length !== Math.min(3, all.length) ||
    all.slice(0, 3).some((q) => !qs.selected.includes(q.topic)) ||
    p.log.length ||
    back.length ||
    p.checked.length ||
    Object.keys(p.notes).length ||
    Object.keys(qs.edits).length
  );
  const order = qs.order.map((t) => all.find((q) => q.topic === t)!).filter(Boolean);
  const chosen = order.filter((q) => qs.selected.includes(q.topic));
  const value = (q: (typeof all)[number]) => qs.edits[q.topic] ?? q.text;
  const outgoing = chosen.map((q, i) => i + 1 + '. ' + value(q).trim()).join('\n\n');
  const canSend = chosen.length > 0 && chosen.every((q) => value(q).trim());
  const current = examples.find((e) => e.text === p.message);
  const available = reviewed(p.facts);
  const manual =
    modal === 'source'
      ? evidence(sourceMsg, { quote: selectedText, topic }, 'Manual', offset)
      : undefined;
  const direct = useRef<HTMLDivElement>(null);
  const [copyFail, setCopyFail] = useState('');
  const [rename, setRename] = useState('');
  const [originalEdit, setOriginalEdit] = useState<Fact>();
  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(undefined), feedback.undo ? 6000 : 2400);
    return () => clearTimeout(t);
  }, [feedback]);
  function go(next: Step) {
    hover(undefined);
    step(next);
    select(undefined);
    expand(undefined);
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => {
      if (innerWidth <= 800 && next !== 'Review') direct.current?.focus({ preventScroll: true });
    });
  }
  function close() {
    setAccepted(undefined);
    cancel.current?.abort();
    cancel.current = undefined;
    loading(false);
    show(undefined);
    warn('');
    setReview(null);
    type('');
    replace(undefined);
    highlight('');
    setCopyFail('');
  }
  function save(next: Project, undo = false) {
    if (!undo) remember((b) => [p, ...b].slice(0, 40));
    const updated = selection(next);
    const retained = qs.order.filter((t) => updated.order.includes(t));
    const accepted = qs.selected.filter((t) => retained.includes(t));
    const priorDefault = selection(p);
    const automatic =
      qs.order.join() === priorDefault.order.join() &&
      qs.selected.join() === priorDefault.selected.join();
    choose(
      automatic
        ? { ...updated, edits: qs.edits }
        : {
            ...qs,
            order: [...retained, ...updated.order.filter((t) => !retained.includes(t))],
            selected: accepted.length ? accepted : updated.selected,
          },
    );
    set(next);
    hover(undefined);
    select(undefined);
  }
  function openProject(next: Project, force = false) {
    if ((changed || !current) && !force) {
      replace(next);
      return;
    }
    set(next);
    setTour(undefined);
    setFeedback(undefined);
    showHighlights(true);
    remember([]);
    choose(selection(next));
    setAI('Local analysis');
    close();
    go('Review');
  }
  function request(edit = false) {
    show('request');
    type(edit ? p.message : '');
    name(edit ? p.name : '');
  }
  function edit(t: Topic, source?: Fact) {
    setOriginalEdit(source);
    setRename(source ? display(source) : '');
    setTopic(t);
    type(p.notes[t] ?? (source ? display(source) : ''));
    show('edit');
  }
  function question(t: Topic) {
    go('Questions');
    expand(t);
    requestAnimationFrame(() => {
      const row = document.getElementById('q-' + t);
      row?.querySelector<HTMLButtonElement>('.questionText')?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'start' });
    });
  }
  function dismissEvidence() {
    select(undefined);
    hover(undefined);
    const origin = evidenceOrigin.current;
    evidenceOrigin.current = undefined;
    requestAnimationFrame(() => {
      if (!origin?.trigger.isConnected) return;
      origin.trigger.focus({ preventScroll: true });
      if (innerWidth <= 800) window.scrollTo({ top: origin.top, behavior: 'instant' });
    });
  }
  function inspect(f: Fact, trigger: HTMLElement) {
    if (f === focus) return dismissEvidence();
    evidenceOrigin.current = { trigger, top: scrollY };
    select(f);
    requestAnimationFrame(() => {
      const inspector = document.getElementById('inspector');
      inspector?.focus({ preventScroll: true });
      inspector?.scrollIntoView({ block: 'nearest' });
    });
  }
  function addSource(msg = p.message) {
    const selection = window.getSelection();
    const text = selection?.toString().trim() || '';
    const original = document.getElementById('original');
    const selected =
      msg === p.message &&
      text &&
      original?.contains(selection?.anchorNode ?? null) &&
      msg.includes(text);
    setSource(msg);
    highlight(selected ? text : '');
    if (selected && original && selection?.rangeCount) {
      const prefix = document.createRange();
      prefix.selectNodeContents(original);
      const range = selection.getRangeAt(0);
      prefix.setEnd(range.startContainer, range.startOffset);
      locate(prefix.toString().length + range.toString().indexOf(text));
    } else locate(-1);
    setTopic('Other');
    show('source');
  }
  function followReview(index: number) {
    requestAnimationFrame(() => {
      const rows = document.querySelectorAll<HTMLElement>('dialog .candidate');
      const next =
        rows[Math.min(index, rows.length - 1)] ??
        document.querySelector<HTMLElement>('dialog .bottom .primary');
      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: 'start' });
    });
  }
  function accept(f: Fact) {
    const index = review?.indexOf(f) ?? -1;
    if (index >= 0) {
      setAccepted({ fact: f, index, prior: p, selection: qs });
      followReview(index);
    }
    save(update(p, f));
    setReview((rows) => rows?.filter((x) => x !== f) ?? null);
    setFeedback(undefined);
  }
  function undoAcceptance() {
    if (!accepted || !review || accepted.prior !== back[0]) return;
    const rows = [...review];
    rows.splice(accepted.index, 0, accepted.fact);
    setReview(rows);
    undo();
    choose(accepted.selection);
    followReview(accepted.index);
    setAccepted(undefined);
  }
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      say(label + ' copied');
    } catch {
      setCopyFail(text);
    }
  }
  async function ai() {
    const controller = new AbortController();
    cancel.current = controller;
    loading(true);
    warn('');
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: p.message, consent: true }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const failure = await res.json().catch(() => ({}));
        if (cancel.current !== controller) return;
        const reason =
          res.status === 429
            ? 'Too many requests. Please wait before retrying.'
            : failure.code === 'configuration'
              ? 'Check the server’s Gemini key and model.'
              : failure.code === 'invalid_response'
                ? 'The response could not be verified.'
                : failure.code === 'timeout'
                  ? 'The provider took too long to respond.'
                  : 'You can add evidence manually.';
        warn('Gemini is unavailable. Your local review is intact. ' + reason);
        return;
      }
      const { suggestions } = (await res.json()) as { suggestions: Fact[] };
      if (cancel.current !== controller) return;
      const known = new Set(p.facts.map(key));
      const next: Fact[] = [];
      for (const c of suggestions) {
        // Local findings already ran at intake. Never resurrect one the reviewer dismissed.
        if (c.origin !== 'Gemini') continue;
        const f = evidence(p.message, c, 'Gemini');
        if (f && !known.has(key(f))) {
          known.add(key(f));
          next.push(f);
        }
      }
      setReview(next);
      setAI('Gemini reviewed');
    } catch {
      if (cancel.current === controller)
        warn(
          'Gemini is unavailable. Your local review is intact. You can select a phrase to add evidence manually.',
        );
    } finally {
      clearTimeout(timer);
      if (cancel.current === controller) loading(false);
    }
  }
  function nextTour() {
    if (tour === 0) {
      setTour(1);
      go('Questions');
    } else if (tour === 1) {
      setTour(2);
      type(examples[0].reply);
      setReview(pending(p, examples[0].reply));
      show('reply');
    } else if (tour === 2) {
      setTour(3);
      go('Brief');
    } else setTour(undefined);
  }
  const tourButton = current === examples[0] && tour === undefined && (
    <button
      className="link tourLaunch"
      onClick={() => {
        go('Review');
        setTour(0);
      }}
    >
      <PlayCircle /> Take a tour
    </button>
  );
  const nav = (
    <nav aria-label="Workflow">
      {steps.map((s) => (
        <button
          key={s}
          aria-label={s}
          aria-current={tab === s ? 'step' : undefined}
          onClick={() => go(s)}
        >
          {s === 'Review' ? (
            <ClipboardCheck />
          ) : s === 'Questions' ? (
            <MessagesSquare />
          ) : (
            <FileText />
          )}
          {s}
          {s === 'Questions' && all.length > 0 && <span className="count">{all.length}</span>}
        </button>
      ))}
    </nav>
  );
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (modal || copyFail || e.defaultPrevented || e.altKey || e.isComposing || e.repeat) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show('actions');
      }
    }
    document.addEventListener('keydown', shortcuts);
    return () => document.removeEventListener('keydown', shortcuts);
  }, [modal, copyFail]);
  const copyBrief = () => copy(report(p.facts, p.checked, 'brief'), 'Brief');
  const undo = () => {
    if (back.length) {
      save(back[0], true);
      remember(back.slice(1));
      say('Last change undone');
    }
  };
  function reorder(i: number, j: number) {
    const positions = Array.from(document.querySelectorAll<HTMLElement>('.result .question')).map(
      (row) => ({ row, top: row.getBoundingClientRect().top }),
    );
    const next = [...qs.order];
    [next[i], next[j]] = [next[j], next[i]];
    choose({ ...qs, order: next });
    requestAnimationFrame(() => {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const { row, top } of positions) {
          const y = top - row.getBoundingClientRect().top;
          if (y)
            row.animate(
              [{ transform: 'translateY(' + y + 'px)' }, { transform: 'translateY(0)' }],
              { duration: 200, easing: 'ease-out' },
            );
        }
      }
      document
        .getElementById('q-' + next[j])
        ?.querySelector('.cluster')
        ?.scrollIntoView({ block: 'nearest' });
    });
  }
  return (
    <>
      <div className="screen" data-desk={desk} data-focus={concentrating}>
        <header>
          <div className="bar">
            <div className="brand">
              <img src="/mark.svg" width="35" alt="" />
              BriefReady
            </div>
            <DeskLamp
              on={desk !== 'Night'}
              toggle={() => appearance.change({ desk: desk === 'Night' ? 'Day' : 'Night' })}
              settings={() => show('appearance')}
            />
            {nav}
            <div className="bar-actions">
              <button
                className="icon quick"
                title="Quick actions (Ctrl / ⌘ K)"
                aria-label="Quick actions"
                aria-keyshortcuts="Control+k Meta+k"
                onClick={() => show('actions')}
              >
                <Search />
              </button>
              <button
                className="icon help"
                title="How it works"
                aria-label="How it works"
                onClick={() => show('help')}
              >
                <CircleHelp />
              </button>
              <button className="new" aria-label="New request" onClick={() => request()}>
                <Plus />
                <span>New request</span>
              </button>
              <button className="primary topcopy" aria-label="Copy brief" onClick={copyBrief}>
                {notice === 'Brief copied' ? (
                  <>
                    <Check />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy />
                    Copy brief
                  </>
                )}
              </button>
            </div>
          </div>
        </header>
        <div className="subbar">
          <button
            className="project"
            title="Browse sample requests"
            onClick={() => show('samples')}
          >
            <span>{p.name}</span>
            <ChevronDown />
            {current && <small>Example</small>}
          </button>
          {concentrating && (
            <button
              className="link leave-focus"
              onClick={() => appearance.change({ focus: false })}
            >
              Exit focus
            </button>
          )}
          {tourButton}
          <button className="mode" onClick={() => show('ai')}>
            <ShieldCheck />
            {stateAI}
            <ChevronDown size={15} />
          </button>

          <div className="subactions">
            <button
              className="icon"
              aria-label="Save or restore"
              title="Save or restore"
              onClick={() => show('recovery')}
            >
              <FolderOpen />
            </button>
            {back.length > 0 && (
              <button aria-label="Undo last change" onClick={undo}>
                <Undo2 /> <span>Undo</span>
              </button>
            )}
            <button
              className="icon"
              title="Revision history"
              aria-label="Revision history"
              onClick={() => show('history')}
            >
              <Clock3 />
            </button>
            <button
              className="icon"
              title="Export project"
              aria-label="Export project"
              onClick={() => show('export')}
            >
              <Download />
            </button>
          </div>
        </div>
        {tour !== undefined && (
          <Guide index={tour} next={nextTour} exit={() => setTour(undefined)} />
        )}
        <main className={'workspace ' + (tab === 'Review' ? '' : 'later')}>
          <article
            className={
              'original' +
              (blueprint ? ' blueprint' : '') +
              (current === examples[0] ? ' bakery' : '') +
              (highlighted ? '' : ' unmarked')
            }
            onKeyDown={(e) => {
              if (e.key === 'Escape' && focus) dismissEvidence();
            }}
          >
            <div className="line panel-title">
              <h1>
                <Mail />
                Client message
              </h1>
              <div className="source-actions">
                <button
                  className="icon sheetToggle"
                  title={blueprint ? 'Show illustrated letter' : 'Show blueprint'}
                  aria-label={blueprint ? 'Show illustrated letter' : 'Show blueprint'}
                  onClick={() => appearance.change({ blueprint: !blueprint })}
                >
                  {blueprint ? <Landscape /> : <DraftingCompass />}
                </button>
                <button
                  className="icon"
                  aria-pressed={highlighted}
                  aria-label="Show highlights"
                  title={highlighted ? 'Hide highlights' : 'Show highlights'}
                  onClick={() => showHighlights(!highlighted)}
                >
                  <Highlighter />
                </button>
                <button className="edit" aria-label="Edit message" onClick={() => request(true)}>
                  <Pencil /> Edit
                </button>
              </div>
            </div>
            {tab === 'Review' && (p.message.length > 300 || p.message.split('\n').length > 10) && (
              <button
                className="jump link"
                onClick={() => {
                  direct.current?.focus({ preventScroll: true });
                  direct.current?.scrollIntoView({ block: 'start' });
                }}
              >
                Jump to scope review <ArrowDown />
              </button>
            )}
            <Source
              message={p.message}
              facts={p.facts}
              focus={lit ?? focus}
              inspect={inspect}
              hover={hover}
            />
            <div className="sourcetools">
              <button onClick={() => addSource()}>
                <Highlighter />
                Add evidence
              </button>
              {tourButton}
            </div>
            {focus && (
              <aside
                className="inspector"
                id="inspector"
                tabIndex={-1}
                aria-label="Evidence details"
              >
                <div className="line">
                  <strong>{focus.topic}</strong>
                  <button className="icon" aria-label="Close evidence" onClick={dismissEvidence}>
                    <X />
                  </button>
                </div>
                <p>
                  <Mark status={focus.status} />
                  {focus.status}{' '}
                  <span className="dim">
                    · {focus.origin} · Characters {focus.start + 1}–
                    {focus.start + focus.quote.length}
                  </span>
                </p>
                <blockquote>“{focus.quote}”</blockquote>
                {focus.source !== p.message && (
                  <details>
                    <summary>View source reply</summary>
                    <p>{focus.source}</p>
                  </details>
                )}
                <div className="cluster">
                  {tab === 'Review' && (
                    <button
                      className="link"
                      onClick={() => {
                        const row = document.getElementById('finding-' + p.facts.indexOf(focus));
                        row?.focus({ preventScroll: true });
                        row?.scrollIntoView({ block: 'center' });
                      }}
                    >
                      View finding <ArrowRight />
                    </button>
                  )}
                  {all.some((q) => q.topic === focus.topic) && (
                    <button className="link" onClick={() => question(focus.topic)}>
                      Review question <ArrowRight />
                    </button>
                  )}
                  <button onClick={() => edit(focus.topic)}>
                    <Pencil />
                    Suggest change
                  </button>
                  <button
                    className="icon"
                    aria-label="Remove finding"
                    onClick={() => {
                      save({
                        ...p,
                        facts: p.facts.filter((f) => f !== focus),
                        log: ['Removed “' + focus.quote + '”', ...p.log],
                      });
                      say('Finding removed', true);
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </aside>
            )}
            {!focus && (
              <Proof
                p={p}
                blueprint={blueprint}
                compact={concentrating || p.message.length > 240}
                play={
                  current && !p.log.length && tour === undefined ? () => show('proof') : undefined
                }
                inspect={() => show('readiness')}
              />
            )}
            <div className="meta">
              <button onClick={() => show('ai')}>
                <ScanText />
                Check with Gemini
              </button>
              <button onClick={() => show('reply')}>
                <MessageSquareReply />
                Add client reply
              </button>
            </div>
          </article>
          <article
            className={tab === 'Questions' ? 'result ask' : 'result'}
            tabIndex={-1}
            ref={direct}
          >
            {tab === 'Review' && (
              <>
                <div className="line panel-title">
                  <h1>
                    <ListChecks />
                    Scope review
                  </h1>
                  <Meter p={p} open={() => show('readiness')} />
                </div>
                <Review
                  key={p.message}
                  p={p}
                  focus={focus}
                  inspect={inspect}
                  ask={question}
                  hover={hover}
                  lit={lit}
                />
                <div className="bottom">
                  <button className="link decisionLink" onClick={() => show('readiness')}>
                    {all.length ? (
                      <>
                        {all.length} open<span>decision{all.length === 1 ? '' : 's'}</span>
                      </>
                    ) : (
                      'Review complete'
                    )}
                  </button>
                  <button
                    className="primary"
                    onClick={() =>
                      all[0]?.impact === 'Conflict'
                        ? question(all[0].topic)
                        : go(all.length ? 'Questions' : 'Brief')
                    }
                  >
                    {all.length
                      ? all[0].impact === 'Conflict'
                        ? 'Resolve conflicts'
                        : all.length === 1
                          ? 'Review question'
                          : 'Review questions'
                      : 'View brief'}{' '}
                    <ArrowRight />
                  </button>
                </div>
              </>
            )}
            {tab === 'Questions' && (
              <>
                <div className="line panel-title">
                  <h1>
                    <MessagesSquare />
                    Ask the client
                  </h1>
                  <button className="edit" disabled={!canSend} onClick={() => show('preview')}>
                    <Eye />
                    Preview
                  </button>
                </div>
                {order.length > 0 ? (
                  <p className="subtitle">
                    {chosen.length} of 3 selected · Reorder or edit before sending.
                  </p>
                ) : (
                  <p className="subtitle">No open decisions. You can review the brief.</p>
                )}
                {order.map((q, i) => {
                  const checked = qs.selected.includes(q.topic),
                    open = expanded === q.topic;
                  return (
                    <section key={q.topic} className="question" id={'q-' + q.topic}>
                      <div className="qhead">
                        <button
                          className="rank"
                          aria-pressed={checked}
                          aria-label={'Select ' + q.topic}
                          onClick={() => {
                            if (!checked && chosen.length === 3) {
                              say('Deselect a question before adding another.');
                              return;
                            }
                            choose({
                              ...qs,
                              selected: checked
                                ? qs.selected.filter((t) => t !== q.topic)
                                : [...qs.selected, q.topic],
                            });
                          }}
                        >
                          {checked ? chosen.indexOf(q) + 1 : <Plus />}
                        </button>
                        <div className="grow min-w-0">
                          <div className="questionTopic">
                            {q.topic} <span>· {q.impact}</span>
                          </div>
                          <button
                            className="questionText"
                            onClick={() => expand(open ? undefined : q.topic)}
                            aria-expanded={open}
                          >
                            {value(q) || 'Enter a question'}
                          </button>
                          <button
                            className="impact"
                            onClick={() => expand(open ? undefined : q.topic)}
                            aria-expanded={open}
                          >
                            {open ? 'Hide details' : q.options ? 'Preview impact' : 'Why ask?'}{' '}
                            {open ? <ChevronUp /> : <ChevronDown />}
                          </button>
                        </div>
                      </div>
                      {open && (
                        <div className="impactDetails">
                          <p>
                            <strong>{q.impact} · </strong>
                            {q.why}
                          </p>
                          {q.options && (
                            <>
                              <small>Possible outcomes only. Neither enters the brief.</small>
                              {[0, 2].map((j) => (
                                <div key={j} className="option">
                                  <b>{q.options![j]}</b>
                                  <p>{q.options![j + 1]}</p>
                                </div>
                              ))}
                            </>
                          )}
                          <label>
                            Edit question
                            <textarea
                              value={value(q)}
                              maxLength={400}
                              rows={3}
                              onChange={(e) =>
                                choose({ ...qs, edits: { ...qs.edits, [q.topic]: e.target.value } })
                              }
                            />
                          </label>
                          <div className="cluster">
                            <button disabled={!i} onClick={() => reorder(i, i - 1)}>
                              <ArrowUp />
                              Move up
                            </button>
                            <button
                              disabled={i === order.length - 1}
                              onClick={() => reorder(i, i + 1)}
                            >
                              <ArrowDown />
                              Move down
                            </button>
                          </div>
                        </div>
                      )}
                    </section>
                  );
                })}
                <div className="bottom">
                  <button onClick={() => show('reply')}>
                    <MessageSquareReply />
                    Client reply
                  </button>
                  {order.length > 0 ? (
                    <button
                      className="primary"
                      aria-label="Copy questions"
                      disabled={!canSend}
                      onClick={() => copy(outgoing, 'Questions')}
                    >
                      {notice === 'Questions copied' ? (
                        <>
                          <Check />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy />
                          Copy questions
                        </>
                      )}
                    </button>
                  ) : (
                    <button className="primary" onClick={() => go('Brief')}>
                      View brief
                      <ArrowRight />
                    </button>
                  )}
                </div>
              </>
            )}
            {tab === 'Brief' && (
              <>
                <div className="line panel-title">
                  <h1>
                    <FileText />
                    Project brief
                  </h1>
                  <span className="open-count">
                    {available.length} verified {available.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <Deliver
                  hover={hover}
                  p={p}
                  edit={edit}
                  inspect={inspect}
                  toggle={(id) =>
                    set({
                      ...p,
                      checked: p.checked.includes(id)
                        ? p.checked.filter((x) => x !== id)
                        : [...p.checked, id],
                    })
                  }
                  ask={question}
                  copy={copy}
                  copied={notice === 'Checklist copied'}
                />
                <div className="bottom">
                  <button onClick={() => show('export')}>
                    <Download />
                    Export
                  </button>
                  <button className="primary" aria-label="Copy brief" onClick={copyBrief}>
                    {notice === 'Brief copied' ? (
                      <>
                        <Check />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy />
                        Copy brief
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </article>
        </main>
        {tab === 'Review' && lit && !modal && !concentrating && lit.source === p.message && (
          <Trace key={desk + key(lit)} index={p.facts.indexOf(lit)} />
        )}
        <footer>
          <span>
            <LockKeyhole />
            <button onClick={() => show('recovery')}>Save or restore privately</button>
          </span>
          <button className="footerkeys" onClick={() => show('actions')}>
            <Keyboard />
            Quick actions <kbd>{/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <button className="appearance-link" onClick={() => show('appearance')}>
            <Palette /> Appearance
          </button>
          <button onClick={() => show('help')}>
            <CircleHelp />
            Privacy &amp; help
          </button>
        </footer>
      </div>
      {modal && (
        <Modal
          title={
            replacement
              ? 'Replace this review?'
              : {
                  actions: 'Quick actions',
                  appearance: 'Appearance',
                  proof: 'From reply to brief',
                  readiness: 'Scope readiness',
                  recovery: 'Private projects',
                  handoff: 'Client preview',
                  samples: 'Choose an example',
                  request: 'Client request',
                  source: 'Add evidence',
                  edit: 'Edit brief',
                  reply: 'Client reply',
                  history: 'Revision history',
                  ai: 'Analysis settings',
                  help: 'How BriefReady works',
                  preview: 'Client message preview',
                  export: 'Export review',
                }[modal]
          }
          close={close}
        >
          {replacement ? (
            <>
              <p>
                Opening this message will clear the current review, its history and any private
                proposals.
              </p>
              <div className="cluster">
                <button onClick={() => replace(undefined)}>Cancel</button>
                <button className="primary" onClick={() => openProject(replacement, true)}>
                  Replace review
                </button>
              </div>
            </>
          ) : (
            <>
              {modal === 'appearance' && <Appearance {...appearance} />}
              {modal === 'proof' && current && (
                <ReplyPreview
                  p={p}
                  reply={current.reply}
                  tryReply={() => {
                    type(current.reply);
                    setReview(pending(p, current.reply));
                    show('reply');
                  }}
                />
              )}
              {modal === 'readiness' && (
                <Breakdown
                  p={p}
                  ask={(t) => {
                    close();
                    question(t);
                  }}
                />
              )}
              {modal === 'recovery' && (
                <Recovery
                  p={p}
                  qs={qs}
                  resume={({ p: restored, qs: restoredQs }) => {
                    openProject(restored, true);
                    choose(restoredQs);
                    say('Private copy restored');
                  }}
                />
              )}
              {modal === 'handoff' && (
                <>
                  <ClientDocument p={p} />
                  <div className="bottom">
                    <button onClick={() => show('export')}>Back</button>
                    {pdfControls}
                  </div>
                </>
              )}
              {modal === 'actions' && (
                <QuickActions
                  actions={[
                    ...steps.map((s, i) => ({
                      name: s,
                      icon: [<ClipboardCheck />, <MessagesSquare />, <FileText />][i],
                      run: () => {
                        close();
                        go(s);
                      },
                    })),
                    { name: 'New request', icon: <Plus />, run: () => request() },
                    {
                      name: 'Appearance and lighting',
                      icon: <Palette />,
                      run: () => show('appearance'),
                    },
                    {
                      name: concentrating ? 'Exit focus mode' : 'Enter focus mode',
                      icon: <ScanText />,
                      run: () => {
                        appearance.change({ focus: !concentrating });
                        close();
                      },
                    },
                    { name: 'Browse examples', icon: <FolderOpen />, run: () => show('samples') },
                    {
                      name: 'Check scope readiness',
                      icon: <ListChecks />,
                      run: () => show('readiness'),
                    },
                    {
                      name: 'Add client reply',
                      icon: <MessageSquareReply />,
                      run: () => show('reply'),
                    },
                    {
                      name: 'Copy brief',
                      icon: <Copy />,
                      run: () => {
                        close();
                        copyBrief();
                      },
                    },
                    { name: 'Preview client brief', icon: <Eye />, run: () => show('handoff') },
                    { name: 'Save or restore', icon: <FolderOpen />, run: () => show('recovery') },
                    { name: 'Export project', icon: <Download />, run: () => show('export') },
                  ]}
                />
              )}
              {modal === 'samples' && (
                <>
                  {examples.map((e, i) => {
                    const Icon = exampleIcons[i] ?? FileText;
                    return (
                      <button
                        className="read example"
                        key={e.name}
                        onClick={() => openProject(project(e.name, e.text))}
                      >
                        <span className="sample-icon">
                          <Icon />
                        </span>
                        <span>
                          <b>{e.name}</b>
                          <small>{e.text}</small>
                        </span>
                        {current === e ? <Check aria-label="Current" /> : <ChevronRight />}
                      </button>
                    );
                  })}
                  <button className="primary" onClick={() => request()}>
                    <Plus />
                    New request
                  </button>
                </>
              )}
              {modal === 'preview' && (
                <>
                  <p className="outgoing">{outgoing}</p>
                  <small>Only these selected questions will be copied.</small>
                  <div className="bottom">
                    <button onClick={close}>Back to edit</button>
                    <button className="primary" onClick={() => copy(outgoing, 'Questions')}>
                      <Copy />
                      Copy questions
                    </button>
                  </div>
                </>
              )}
              {modal === 'request' && (
                <form
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.requestSubmit();
                    }
                  }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    const next = project(title.trim(), draft.trim());
                    openProject({ ...next, name: next.name || projectName(next.facts) });
                  }}
                >
                  <div className="name-field">
                    <label>
                      Project name (optional)
                      <input
                        maxLength={70}
                        placeholder={suggested || 'Auto-name from the client message'}
                        value={title}
                        onChange={(e) => name(e.target.value)}
                      />
                    </label>
                    {suggested && suggested !== 'Untitled project' && (
                      <button
                        type="button"
                        className="use-name"
                        aria-label="Edit suggested name"
                        title="Edit suggested name"
                        onClick={(e) => {
                          name(suggested);
                          e.currentTarget.form?.querySelector('input')?.focus();
                        }}
                      >
                        <Pencil />
                      </button>
                    )}
                  </div>
                  <label>
                    Client message
                    <textarea
                      autoFocus
                      required
                      rows={7}
                      maxLength={4000}
                      value={draft}
                      onChange={(e) => type(e.target.value)}
                      placeholder="Paste a client email or chat message…"
                    />
                  </label>
                  <small>
                    Remove personal details first. Analysis stays on this device unless you choose
                    Gemini.
                  </small>
                  <div className="bottom">
                    {!draft && (
                      <button type="button" className="link" onClick={() => show('samples')}>
                        <FolderOpen />
                        Examples
                      </button>
                    )}
                    {draft && <small>{draft.length} / 4000</small>}
                    <button className="primary" disabled={!draft.trim()}>
                      Review request <ArrowRight />
                    </button>
                  </div>
                </form>
              )}
              {modal === 'source' && (
                <>
                  <p>Select the exact words in the message, then assign a topic.</p>
                  <textarea
                    aria-label="Source text"
                    readOnly
                    rows={5}
                    value={sourceMsg}
                    onSelect={(e) => {
                      const el = e.currentTarget;
                      const raw = el.value.slice(el.selectionStart, el.selectionEnd);
                      highlight(raw.trim());
                      locate(el.selectionStart + raw.indexOf(raw.trim()));
                    }}
                  />
                  <label>
                    Or pick a sentence
                    <select
                      value={offset}
                      onChange={(e) => {
                        const start = Number(e.target.value);
                        const sentence = sourceMsg.slice(start).match(/^[^.!?;\n]+/);
                        locate(start);
                        highlight(start < 0 ? '' : sentence?.[0].trim() || '');
                      }}
                    >
                      <option value="-1">Choose a sentence</option>
                      {[...sourceMsg.matchAll(/[^.!?;\n]+/g)]
                        .filter((m) => m[0].trim())
                        .map((m) => {
                          const i = m.index! + m[0].indexOf(m[0].trim());
                          return (
                            <option value={i} key={i}>
                              {m[0].trim().slice(0, 75)}
                            </option>
                          );
                        })}
                    </select>
                  </label>
                  <label>
                    Topic{' '}
                    <select value={topic} onChange={(e) => setTopic(e.target.value as Topic)}>
                      {topics.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  {manual ? (
                    <>
                      <p>
                        <b>
                          {manual.topic} · {manual.status}
                        </b>{' '}
                        “{manual.quote}”
                      </p>
                      {p.facts.some((f) => key(f) === key(manual)) ? (
                        <small>Already included.</small>
                      ) : p.facts.some((f) => clashes(f, manual)) ? (
                        <p className="alert">
                          This conflicts with existing evidence. Review the client reply instead.
                        </p>
                      ) : (
                        <button
                          className="primary"
                          onClick={() => {
                            accept(manual);
                            close();
                            say('Evidence added', true);
                          }}
                        >
                          Add quote
                        </button>
                      )}
                    </>
                  ) : (
                    <small>Highlight a phrase from one sentence.</small>
                  )}
                </>
              )}
              {modal === 'edit' && (
                <>
                  {originalEdit && (
                    <>
                      <small>
                        Choose a source-backed phrasing for the brief. Custom text stays private
                        until the client confirms it.
                      </small>
                      <blockquote>{originalEdit.source}</blockquote>
                      <div className="cluster">
                        {wordings(originalEdit).map((word, i) => (
                          <button
                            key={i}
                            className="link"
                            aria-pressed={draft === word}
                            onClick={() => type(word)}
                          >
                            {i ? 'Action wording' : 'Exact quote'}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <label>
                    {topic}
                    <textarea
                      rows={4}
                      maxLength={800}
                      value={draft}
                      onChange={(e) => type(e.target.value)}
                    />
                  </label>
                  {originalEdit && wordings(originalEdit).includes(draft.trim()) ? (
                    <small>Linked to the original source.</small>
                  ) : (
                    <p>{protectedReason(p, topic, draft)}</p>
                  )}
                  {originalEdit && (
                    <div className="cluster">
                      <button
                        disabled={p.facts.indexOf(originalEdit) === 0}
                        onClick={() => {
                          save({
                            ...p,
                            facts: [originalEdit, ...p.facts.filter((x) => x !== originalEdit)],
                            log: ['Moved ' + topic + ' to top', ...p.log],
                          });
                          close();
                        }}
                      >
                        <ArrowUp />
                        Move to top
                      </button>
                      <button
                        onClick={() => {
                          save({
                            ...p,
                            facts: p.facts.filter((x) => x !== originalEdit),
                            log: ['Removed “' + originalEdit.quote + '”', ...p.log],
                          });
                          close();
                          say('Finding removed', true);
                        }}
                      >
                        <Trash2 />
                        Remove finding
                      </button>
                    </div>
                  )}
                  <div className="cluster">
                    <button onClick={() => addSource()}>
                      <Highlighter />
                      Add evidence
                    </button>
                    {originalEdit && wordings(originalEdit).includes(draft.trim()) ? (
                      <button
                        className="primary"
                        disabled={draft.trim() === rename}
                        onClick={() => {
                          save({
                            ...p,
                            facts: p.facts.map((f) =>
                              f === originalEdit ? { ...f, wording: draft.trim() } : f,
                            ),
                            log: ['Updated wording for ' + topic, ...p.log],
                          });
                          close();
                          say('Brief updated', true);
                        }}
                      >
                        Apply to brief
                      </button>
                    ) : (
                      <button
                        className="primary"
                        disabled={!draft.trim() && !p.notes[topic]}
                        onClick={() => {
                          const notes = { ...p.notes };
                          if (draft.trim()) notes[topic] = draft.trim();
                          else delete notes[topic];
                          save({
                            ...p,
                            notes,
                            log: [
                              (draft.trim() ? 'Proposed ' : 'Cleared proposal for ') + topic,
                              ...p.log,
                            ],
                          });
                          close();
                          go('Brief');
                          say('Private proposal updated', true);
                        }}
                      >
                        {draft.trim() ? 'Save proposal' : 'Remove proposal'}
                      </button>
                    )}
                  </div>
                </>
              )}
              {modal === 'reply' && (
                <>
                  {review === null ? (
                    <>
                      <label>
                        Paste the client’s response
                        <textarea
                          rows={5}
                          value={draft}
                          maxLength={4000}
                          onChange={(e) => type(e.target.value)}
                          placeholder="Paste their answer here…"
                        />
                      </label>
                      <small>Replies are reviewed locally. Accept changes one at a time.</small>
                      <div className="bottom">
                        {current && (
                          <button className="link" onClick={() => type(current.reply)}>
                            Try sample reply
                          </button>
                        )}
                        <button
                          className="primary"
                          disabled={!draft.trim()}
                          onClick={() => setReview(pending(p, draft.trim()))}
                        >
                          Compare reply
                          <ArrowRight />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <blockquote>{draft}</blockquote>
                      {review.length === 0 && (
                        <p>
                          No pending suggestions. You can select any missed detail in the reply
                          yourself.
                        </p>
                      )}
                      <div className="cluster">
                        <button className="link" onClick={() => addSource(draft.trim())}>
                          <Highlighter />
                          Select quote
                        </button>
                        <button
                          onClick={() => {
                            setAccepted(undefined);
                            setReview(null);
                          }}
                        >
                          Edit reply
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
              {modal === 'ai' && (
                <>
                  <p>
                    <b>Local analysis by default</b>
                  </p>
                  <p>
                    No client text leaves your browser during local review. You can add missed
                    quotes manually.
                  </p>
                  <p>
                    For a second opinion, send just the original message to Google Gemini through
                    our server. Remove personal or confidential information first. Review each
                    suggestion before adding it.
                  </p>
                  {review === null ? (
                    <button className="primary" disabled={busy} onClick={ai}>
                      {busy ? <LoaderCircle className="spin" /> : <ScanText />}
                      {busy ? 'Checking…' : 'Send message to Gemini'}
                    </button>
                  ) : (
                    !review.length && <p>No further unique quotes to review.</p>
                  )}
                </>
              )}
              {review !== null && (modal === 'ai' || modal === 'reply') && (
                <>
                  <ReviewProgress
                    p={p}
                    previous={accepted?.prior}
                    topic={accepted?.fact.topic}
                    undo={undoAcceptance}
                  />
                  {review.map((f) => (
                    <CandidateRow
                      key={key(f)}
                      p={p}
                      f={f}
                      accept={() => accept(f)}
                      ignore={() => {
                        followReview(review.indexOf(f));
                        setReview(review.filter((x) => x !== f));
                      }}
                    />
                  ))}
                  <div className="bottom">
                    <button
                      className="primary"
                      onClick={() => {
                        close();
                        if (tour === 2) setTour(3);
                        go('Brief');
                      }}
                    >
                      View updated brief <ArrowRight />
                    </button>
                  </div>
                </>
              )}
              {modal === 'history' && (
                <>
                  <p>Save a snapshot before leaving to keep this revision history.</p>
                  {p.log.length ? (
                    p.log.map((entry, i) => (
                      <p key={i} className="log">
                        {entry}
                      </p>
                    ))
                  ) : (
                    <small>No revisions yet.</small>
                  )}
                  <button disabled={!back.length} className="secondary" onClick={undo}>
                    <Undo2 />
                    Undo last change
                  </button>
                </>
              )}
              {modal === 'export' && (
                <>
                  <p>
                    Share the agreed scope, exclusions, open decisions, acceptance criteria and
                    checklist with your client. Private proposals stay here.
                  </p>
                  <button className="link" onClick={() => show('handoff')}>
                    <Eye />
                    Preview client brief
                  </button>
                  <div className="cluster export-files">
                    <button className="secondary" onClick={() => writeFile(p)}>
                      <Download />
                      Markdown
                    </button>
                    {pdfControls}
                  </div>
                  <button className="link" onClick={() => copy(handoffText(p), 'Full report')}>
                    <Copy />
                    Copy full report
                  </button>
                </>
              )}
              {modal === 'help' && (
                <>
                  {current === examples[0] && (
                    <button
                      className="link"
                      onClick={() => {
                        close();
                        go('Review');
                        setTour(0);
                      }}
                    >
                      Take a tour <ArrowRight />
                    </button>
                  )}
                  <h3>1. Review the message</h3>
                  <p>
                    Start a new request or use an example. Select a finding to trace it back to the
                    message. Use Add evidence to capture a missed phrase.
                  </p>
                  <h3>2. Ask the client</h3>
                  <p>
                    Compare possible outcomes, edit your top three questions and copy them. Paste a
                    reply to approve individual changes.
                  </p>
                  <h3>3. Deliver the brief</h3>
                  <p>
                    Review confirmed work and exclusions. Select the pencil to propose edits. A
                    private note never becomes a client commitment by itself.
                  </p>
                  <h3>Privacy</h3>
                  <p>
                    Your review stays in this tab unless you save a private snapshot or download a
                    backup. Gemini receives the original message only when you choose to send it. We
                    do not log message bodies in this app.
                  </p>
                  <button className="primary" onClick={close}>
                    Got it
                  </button>
                </>
              )}
              {error && (
                <p role="alert" className="alert">
                  {error}
                </p>
              )}
            </>
          )}
          {copyFail && (
            <label>
              Clipboard unavailable. Copy this text manually.
              <textarea readOnly onFocus={(e) => e.target.select()} value={copyFail} />
            </label>
          )}
          {notice && !feedback?.undo && <p role="status">{notice}</p>}
        </Modal>
      )}
      {!modal && copyFail && (
        <Modal title="Copy manually" close={close}>
          <textarea
            aria-label="Text to copy"
            rows={8}
            readOnly
            onFocus={(e) => e.target.select()}
            value={copyFail}
          />
        </Modal>
      )}
      {!modal && notice?.endsWith(' copied') && (
        <span className="sr-only" role="status">
          {notice}
        </span>
      )}
      {!modal && notice && !notice.endsWith(' copied') && (
        <div className="toast" role="status">
          <Check />
          {notice}
          {feedback?.undo && back.length > 0 && <button onClick={undo}>Undo</button>}
        </div>
      )}
      <section className="printing">
        <ClientDocument p={p} />
      </section>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
