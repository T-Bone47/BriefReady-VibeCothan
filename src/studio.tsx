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
  PanelsTopLeft,
  CalendarDays,
  PenTool,
  ChartColumn,
  ClipboardList,
  Scissors,
} from 'lucide-react';
import { readiness, reviewed, type Fact } from './engine';
import { compare, update, pending, type Project } from './review';
import { examples } from './examples';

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
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(review);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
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
        <circle cx={width} cy={delta} r="4.5" />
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

const symbols = [Cake, Scissors, CalendarDays, PanelsTopLeft, PenTool, ChartColumn, ClipboardList];
export function Proof({ p, play, inspect }: { p: Project; play?: () => void; inspect: () => void }) {
  const facts = reviewed(p.facts);
  const { open } = readiness(p.facts);
  const deliverable = facts.find((f) => f.topic === 'Deliverable' && f.status === 'Confirmed')?.quote;
  const date = facts.find((f) => f.topic === 'Launch date' && f.status === 'Confirmed');
  const deadlineOpen = open.some((q) => q.topic === 'Launch date');
  const detail = deadlineOpen ? 'Date needed' : date?.quote;
  const Icon = symbols[examples.findIndex((e) => e.text === p.message)] ?? ScanLine;
  return (
    <div className="drawing">
      <div className="proof">
        <div className="slip">
          <div className="technical" aria-hidden="true">
            <Icon />
          </div>
          <div className="spec">
            <div className="serial">
              <i />
              Scope snapshot
            </div>
            <strong title={deliverable}>{deliverable || 'Deliverable pending'}</strong>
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
  const [playing, play] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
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
                aria-label={i ? 'Show answer ' + i + ' for ' + change?.topic : 'Show original review'}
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
