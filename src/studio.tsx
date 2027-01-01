import { useEffect, useState, useLayoutEffect } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  CalendarDays,
  Monitor,
  Smartphone,
  ClipboardList,
  Scissors,
  MessagesSquare,
} from 'lucide-react';
import { readiness, reviewed, type Fact } from './engine';
import { compare, update, pending, type Project } from './review';

// Only draw in the gutter, so the line never obscures the original quote.
export function Trace({ index }: { index: number }) {
  const [line, draw] = useState<{
    left: number;
    top: number;
    width: number;
    delta: number;
    color: string;
  }>();
  useLayoutEffect(() => {
    const row = document.getElementById('finding-' + index);
    const mark = document.querySelector('#original mark[data-active="true"]');
    const panel = mark?.closest('.original');
    const review = row?.closest('.result');
    if (!row || !mark || !panel || !review) return;
    const measure = () => {
      const a = panel.getBoundingClientRect();
      const b = review.getBoundingClientRect();
      const m = mark.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      const start = m.top + m.height / 2;
      const end = r.top + r.height / 2;
      if (
        !r.height ||
        b.left <= a.right ||
        start < a.top ||
        start > a.bottom ||
        Math.min(start, end) < 0 ||
        Math.max(start, end) > innerHeight
      ) {
        draw(undefined);
        return;
      }
      draw({
        left: a.right,
        top: start,
        width: b.left - a.right,
        delta: end - start,
        color: getComputedStyle(row).getPropertyValue('--tone'),
      });
    };
    measure();
    let frame = 0;
    const schedule = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          measure();
        });
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(panel);
    observer.observe(review);
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [index]);
  if (!line) return null;
  const { left, top, width, delta, color } = line;
  return (
    <svg className="evidence-trace" aria-hidden="true" style={{ left, top, color }}>
      <path
        d={`M0 0 C${width * 0.8} 0 ${width * 0.2} ${delta} ${width} ${delta}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        pathLength="1"
      />
      <g stroke="white" strokeWidth="1.6" fill="currentColor">
        <circle r="4.5" />
        <circle className="trace-end" cx={width} cy={delta} r="4.5" />
      </g>
    </svg>
  );
}

function Cake() {
  return (
    <svg
      className="pastry"
      viewBox="0 0 128 112"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <pattern id="crumb" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M1 1h.1m3 3h.1" strokeWidth="1.3" />
        </pattern>
        <pattern
          id="icing"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(40)"
        >
          <path d="M0 0v4" strokeWidth="1.6" />
        </pattern>
      </defs>
      <path fill="#fff8dc" d="M8 82Q8 67 65 67T122 82Q119 101 64 101T8 82Z" />
      <ellipse cx="65" cy="82" rx="57" ry="14" />
      <ellipse cx="65" cy="82" rx="49" ry="10" strokeWidth="1" />
      <path fill="#fff7dd" d="M24 49 85 25Q106 31 106 54L105 80Q99 85 88 86L24 80Z" />
      <path fill="#ffcd62" d="M24 49 106 54 105 80Q99 85 88 86L24 80Z" />
      <path fill="url(#crumb)" d="M24 49 91 56 88 86 24 80Z" />
      <path fill="url(#icing)" d="M90 55 106 54 105 80Q99 85 88 86Z" />
      <path fill="#fffdf2" d="M24 60 89 66Q99 66 106 61V67Q98 72 89 72L24 66Z" />
      <path
        fill="#fffdf2"
        d="M23 47 84 23Q109 27 107 55Q102 56 102 61Q98 65 97 58Q96 55 94 60Q91 70 87 61Q85 52 79 56Q77 61 74 58Q71 55 66 56Q64 65 60 58T50 55L25 52Z"
      />
      <path d="M23 47 90 53Q103 53 107 49M90 53Q91 38 74 30M37 45l26-10M50 46l10-4M99 43q1-8-9-13" />
      <path
        fill="#fffdf2"
        d="M53 36Q48 31 57 28Q56 23 64 23Q69 18 69 15Q75 17 74 23Q83 25 80 30Q90 36 78 40Q62 44 53 36Z"
      />
      <path d="M53 36Q72 32 74 23M65 41Q79 36 80 30M57 28l7-2" />
      <path fill="#ff9e64" d="M64 22Q60 9 73 10Q86 6 86 18T73 30Q67 30 64 22Z" />
      <path d="M72 15Q76 3 90 3M71 14l4 1M78 26l4-4m-2 0 3-4M12 34h12m-6-6v12M109 21h9m-4-4v9M40 15v6m-3-3h6" />
      <path stroke="#fffbea" strokeWidth="3" d="M67 19q0-3 2-4" />
      <path
        strokeWidth="1"
        d="M14 57v16m-3-13 3-3 3 3m-6 10 3 3 3-3M28 106h70m-67-3-3 3 3 3m64-6 3 3-3 3"
      />
    </svg>
  );
}

// Artwork is decorative only. It never contributes evidence or changes project scope.
const bakeryPattern = /\b(cakes?|baker(y|ies)|pastries|cupcakes?)\b/i;
function Stamp({ kind, text }: { kind: string; text: string }) {
  if (bakeryPattern.test(text)) return <Cake />;
  const Icon = /\b(salon|haircut|barber)\b/i.test(text)
    ? Scissors
    : kind === 'Form'
      ? ClipboardList
      : kind === 'App'
        ? Smartphone
        : kind === 'Chatbot'
          ? MessagesSquare
          : Monitor;
  return (
    <svg
      viewBox="0 0 112 98"
      className="stamp"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 85h104M10 90h75M14 13h8m-4-4v8m70 0h9m-4-4v8" strokeWidth="1.4" />
      {kind === 'Store' ? (
        <>
          <path fill="#fffdf3" d="M19 37h74v48H19Z" />
          <path
            fill="#ffcd62"
            d="M12 39 23 18h66l11 21v4q-9 12-18 0-9 12-18 0-8 12-16 0-9 12-18 0-9 12-18 0Z"
          />
          <path d="M12 39h88M30 43l6-25m12 25 2-25m14 25-2-25m20 25-6-25M29 85V56h19v29M57 56h28v19H57zM64 65l4-4m-2 9 10-10" />
        </>
      ) : kind === 'Design' ? (
        <>
          <path fill="#ffcd62" d="M18 72 50 15l17 10-32 56Z" />
          <path fill="#fffaf1" d="m18 72-4 15 21-6ZM41 82 80 19l18 11-33 52Z" />
          <path d="m28 56 17 10M49 70l6 4m1-16 7 4m1-16 6 4m1-15 8 5" />
          <circle cx="75" cy="66" r="16" fill="#ffc183" />
          <path d="M75 50v32m-16-16h32M80 14V6m-4 4h8" />
        </>
      ) : kind === 'Dashboard' ? (
        <>
          <rect x="11" y="22" width="90" height="54" rx="5" fill="#fffdf5" />
          <path d="M12 33h88m-81-5h1m5 0h1M47 76v9m18-9v9" />
          <path d="M20 67V55h11v12Zm19 0V46h11v21Zm19 0V50h11v17Z" fill="#ffce63" />
          <path d="M22 48 45 38l17 5 23-13m-8 1 8-1-1 8" />
          <circle cx="85" cy="56" r="9" fill="#ffc183" />
        </>
      ) : (
        <>
          <circle cx="56" cy="49" r="34" fill="#ffe197" />
          <circle cx="56" cy="49" r="30" strokeDasharray="2 4" />
          <Icon x="36" y="29" width="40" height="40" strokeWidth="1.4" />
        </>
      )}
    </svg>
  );
}
function Scenery({ kind }: { kind: string }) {
  return (
    <svg
      className="scenery"
      viewBox="0 0 600 138"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
    >
      {kind === 'Design' ? (
        <>
          <path d="M-10 110C42 -80 98 128 214 111S510 -20 610 102M-10 121C42 -69 98 139 214 122S510 -9 610 113" />
          <g strokeDasharray="4 4">
            <path d="M0 34h600M23 0v138M563 0v138M0 116h600M0 124L590 8M18 22l560 110" />
          </g>
          {[18, 26, 42, 54].map((r) => (
            <g key={r}>
              <circle cx="36" cy="107" r={r} />
              <circle cx="558" cy="77" r={r} />
            </g>
          ))}
        </>
      ) : kind === 'Store' ? (
        Array.from({ length: 8 }, (_, i) => (
          <g transform={'translate(' + (i * 81 - 12) + ' ' + (i % 3) * 9 + ')'} key={i}>
            <path d="M0 138V42h80v96M3 42V22h74v20M9 37V27h62v10ZM2 44l-4 18h84l-4-18M9 138V78h23v60M41 78h29v38H41zM9 90h23m-8 22h4M47 94l11-11m-7 15 11-11M37 122h37" />
            {Array.from({ length: 7 }, (_, j) => (
              <path
                key={j}
                transform={'translate(' + (j * 12 - 2) + ' 0)'}
                d="M2 44 0 62q6 14 12 0V44"
              />
            ))}
          </g>
        ))
      ) : (
        <>
          <path d="M0 126h600M0 102h600M0 78h600M0 54h600" strokeDasharray="3 4" />
          {Array.from({ length: 30 }, (_, i) => (
            <path key={i} d={'M' + (i * 20 + 3) + ' 126v-' + (11 + ((i * 23) % 67)) + 'h12V126Z'} />
          ))}
          <path d="m-5 79 43 21 59-64 210 60 124-28 92 33 83-90" strokeWidth="2" />
          <circle cx="38" cy="100" r="5" />
          <circle cx="523" cy="101" r="5" />
        </>
      )}
    </svg>
  );
}

export function Proof({
  p,
  play,
  inspect,
  blueprint,
  compact,
}: {
  p: Project;
  play?: () => void;
  inspect: () => void;
  blueprint: boolean;
  compact: boolean;
}) {
  const facts = reviewed(p.facts);
  const { open, resolved, decisions, percent, kind } = readiness(p.facts);
  const deliverable = facts.find(
    (f) => f.topic === 'Deliverable' && f.status === 'Confirmed',
  )?.quote;
  const date = facts.find((f) => f.topic === 'Launch date' && f.status === 'Confirmed');
  const deadlineOpen = open.some((q) => q.topic === 'Launch date');
  const detail = deadlineOpen ? 'Date needed' : date?.quote;
  const count = resolved.length + '/' + decisions.length;
  if (compact)
    return (
      <div className="compact-proof">
        <button onClick={inspect}>{count} resolved</button>
        {play && (
          <button onClick={play}>
            <Play />
            Play reply
          </button>
        )}
      </div>
    );
  const bakery = bakeryPattern.test(p.message);
  const customScene = !bakery && ['Design', 'Store', 'Dashboard'].includes(kind);
  return (
    <div className={'drawing' + (bakery ? ' bakery-scene' : '')} data-kind={kind}>
      {customScene ? (
        <Scenery kind={kind} />
      ) : (
        !blueprint && <div aria-hidden="true" className="flight" />
      )}
      <div className="proof">
        <div className="slip">
          <div className="technical" aria-hidden="true">
            <Stamp text={p.message} kind={kind} />
          </div>
          <div className="spec">
            <div className="serial" title={count + ' decisions resolved'}>
              <i />
              Scope · {count}
            </div>
            <strong title={deliverable}>
              {deliverable || 'Deliverable pending'}
              <i
                className="ticket-progress"
                style={{ transform: 'scaleX(' + percent / 100 + ')' }}
              />
            </strong>
            <span key={detail} className="proof-date" title={detail}>
              {detail ? (
                <>
                  <CalendarDays />
                  {detail}
                </>
              ) : (
                <>
                  {open.length} open {open.length === 1 ? 'decision' : 'decisions'}
                </>
              )}
            </span>
          </div>
        </div>
        <button className="stub" onClick={play || inspect}>
          {play ? (
            <>
              <Play fill="currentColor" />
              <span>Play reply</span>
            </>
          ) : (
            <>
              <ScanLine />
              <span>Details</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function previewFrames(p: Project, reply: string) {
  let snapshot = p;
  const frames: { snapshot: Project; change?: Fact }[] = [{ snapshot }];
  for (const change of pending(p, reply)) {
    snapshot = update(snapshot, change);
    frames.push({ snapshot, change });
  }
  return frames;
}
export function ReplyPreview({
  p,
  reply,
  tryReply,
}: {
  p: Project;
  reply: string;
  tryReply: () => void;
}) {
  const [frames] = useState(() => previewFrames(p, reply));
  const [index, set] = useState(0);
  const [playing, play] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const last = frames.length - 1;
  const { snapshot, change } = frames[index];
  const comparison = change && compare(frames[index - 1].snapshot, change);
  const { resolved, decisions, open } = readiness(snapshot.facts);
  const prior = change
    ? readiness(frames[index - 1].snapshot.facts).open.find((q) => q.topic === change.topic)
    : undefined;
  useEffect(() => {
    if (!playing || index === last) return;
    const id = window.setTimeout(() => set(index + 1), index ? 4300 : 2900);
    return () => window.clearTimeout(id);
  }, [playing, index, last]);
  function seek(i: number) {
    play(false);
    set(i);
  }
  return (
    <div className="screening">
      <p>See how each answer would change this brief. Your review stays untouched.</p>
      <section className="reel" aria-label="Sample reply">
        <small>Example client reply</small>
        <blockquote>
          {change ? (
            <>
              {reply.slice(0, change.start)}
              <mark>{change.quote}</mark>
              {reply.slice(change.start + change.quote.length)}
            </>
          ) : (
            reply
          )}
        </blockquote>
        <div className="filmControls">
          <button
            className="icon"
            aria-label={index === last ? 'Replay' : playing ? 'Pause example' : 'Play example'}
            onClick={() => {
              if (index === last) {
                set(0);
                play(true);
              } else play(!playing);
            }}
          >
            {index === last ? <RotateCcw /> : playing ? <Pause /> : <Play />}
          </button>
          <button
            className="icon"
            aria-label="Previous frame"
            disabled={!index}
            onClick={() => seek(index - 1)}
          >
            <ChevronLeft />
          </button>
          <div>
            {frames.map(({ change }, i) => (
              <button
                key={i}
                aria-current={index === i ? 'step' : undefined}
                className={index >= i ? 'seen' : ''}
                aria-label={
                  i ? 'Show answer ' + i + ' for ' + change?.topic : 'Show original review'
                }
                onClick={() => seek(i)}
              />
            ))}
          </div>
          <button
            className="icon"
            aria-label="Next frame"
            disabled={index === last}
            onClick={() => seek(index + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
      <section className="impact-frame" aria-live="polite">
        <div className="line">
          <b>{change?.topic || 'Original request'}</b>
          <span>
            {resolved.length}/{decisions.length} resolved
          </span>
        </div>
        <div className="ticks" aria-hidden="true">
          {decisions.map((t, i) => (
            <i key={t} className={i < resolved.length ? 'done' : ''} />
          ))}
        </div>
        <div key={index} className="frame-copy">
          {change ? (
            <>
              <p>
                {comparison?.conflicts
                  ? 'Replacing “' +
                    comparison.removed.map((f) => f.quote).join('”, “') +
                    '” needs your approval.'
                  : prior?.text || 'The client added a detail.'}
              </p>
              <strong>
                <Check />
                {change.quote}
              </strong>
            </>
          ) : (
            <p>{open.length} decisions still need an answer. The original message stays on file.</p>
          )}
        </div>
      </section>
      <button className="primary" onClick={tryReply}>
        Review example reply <ArrowRight />
      </button>
    </div>
  );
}
