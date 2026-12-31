import { Check } from 'lucide-react';
import { clientScope } from './handoff';
import type { Project } from './review';

function Drawing() {
  return (
    <svg
      className="brief-art"
      viewBox="0 0 164 92"
      aria-hidden="true"
      fill="none"
      stroke="#22478c"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g strokeWidth=".8" stroke="#9eb5dc">
        {[18, 34, 50, 66, 82, 98, 114, 130, 146].map((x) => (
          <path key={x} d={`M${x} 10v72`} />
        ))}
        {[14, 30, 46, 62, 78].map((y) => (
          <path key={y} d={`M9 ${y}h147`} />
        ))}
      </g>
      <path d="M13 14h10m-5-5v10m124 59h9m-5-5v10M26 66h9m-4-4v9m96-55h8m-4-4v8" />
      <path fill="#adc8ff" d="M38 19 88 6l17 63-50 13Z" />
      <g transform="rotate(7 79 44)">
        <path fill="white" d="M54 11h41l12 12v56H54z" />
        <path fill="#ffd062" d="M95 11v12h12Z" />
        <path strokeWidth="2.5" d="M64 27h15m-15 9h31m-31 8h25" />
        <path fill="#dcf3e9" d="M64 54h13v13H64Z" />
        <path stroke="#12644c" strokeWidth="2.5" d="m67 59 4 4 11-13" />
      </g>
      <path d="m90 70 4-12 34-31 7 8-34 31Z" fill="#ffcc5b" />
      <path d="m94 58 7 8-11 4Z" fill="white" />
      <path d="m124 31 7 8m-31 20 25-23M91 69l3-3" />
    </svg>
  );
}
function Heading({ n, title, detail }: { n: number; title: string; detail?: string }) {
  return (
    <h2>
      <span>0{n}</span>
      {title}
      {detail && <small>{detail}</small>}
    </h2>
  );
}
function Row({ label, value, excluded = false }: { label: string; value: string; excluded?: boolean }) {
  return (
    <div className={'brief-row' + (excluded ? ' outside' : '')}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function ClientDocument({ p }: { p: Project }) {
  const { agreed, acceptance, excluded, open, tasks, resolved, total, confirmation } = clientScope(p);
  const complete = tasks.filter((t) => t.done).length;
  const scope = [...agreed, ...acceptance.map((value) => ({ topic: 'Acceptance criteria', value }))];
  const lines = tasks.length * 2 + open.length;
  return (
    <div
      className={
        'client-sheet' +
        (lines > 13 && lines <= 17 ? ' condensed' : '') +
        (lines > 17 ? ' extended' : '')
      }
    >
      {/* Repeat the masthead and reserve a printable edge on continuation sheets. */}
      <table role="presentation" className="sheet-frame">
        <thead>
          <tr>
            <td>
              <div className="sheet-brand">
                <strong>
                  <svg aria-hidden="true" viewBox="0 0 40 40">
                    <path fill="#8ba5f0" d="M1 7 24 2 33 33 8 38Z" />
                    <path fill="#203f82" d="M10 3h19l9 9v23H10Z" />
                    <path fill="#f9bf47" d="M28 3v10h10Z" />
                    <path
                      stroke="white"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      fill="none"
                      d="M16 17h14M16 23h7m0 5 3 3 7-8"
                    />
                  </svg>
                  BriefReady
                </strong>
                <span>Project brief</span>
              </div>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div className="sheet-title">
                <div>
                  <h1>{p.name}</h1>
                  <div className="sheet-status">
                    <span className="slices" aria-hidden="true">
                      {Array.from({ length: total }, (_, i) => (
                        <i key={i} className={i < resolved ? 'filled' : ''} />
                      ))}
                    </span>
                    {resolved} of {total} decisions resolved
                  </div>
                </div>
                <Drawing />
              </div>
              <section>
                <Heading n={1} title="Agreed scope" />
                <dl>
                  {scope.map(({ topic, value }, i) => (
                    <Row key={i} label={topic} value={value} />
                  ))}
                  {!scope.length && <Row label="Work" value="No work confirmed yet." />}
                  {excluded.length ? (
                    excluded.map((s, i) => <Row key={i} excluded label="Out of scope" value={s} />)
                  ) : (
                    <Row label="Out of scope" value="No exclusions stated." />
                  )}
                </dl>
              </section>
              <section className="open-items">
                <Heading
                  n={2}
                  title="Open decisions"
                  detail={open.length ? open.length + ' to confirm' : 'None open'}
                />
                {open.length ? (
                  <dl>
                    {open.map((q) => (
                      <Row key={q.topic} label={q.topic} value={q.text} />
                    ))}
                  </dl>
                ) : (
                  <div className="empty-row">No questions remain in this review.</div>
                )}
              </section>
              <div className="closing">
                <section>
                  <Heading
                    n={3}
                    title="Delivery checklist"
                    detail={tasks.length ? complete + ' of ' + tasks.length + ' done' : undefined}
                  />
                  {tasks.length ? (
                    <ul>
                      {tasks.map(({ done, text }, i) => (
                        <li key={i}>
                          <span
                            className={'task-box' + (done ? ' done' : '')}
                            role="img"
                            aria-label={done ? 'Completed' : 'Incomplete'}
                          >
                            {done && <Check strokeWidth={3} />}
                          </span>
                          <span>{text}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="empty-row">Tasks will appear once the scope is confirmed.</div>
                  )}
                </section>
                <section className="sign-off">
                  <Heading n={4} title="Client confirmation" />
                  <div>{confirmation}</div>
                  <div className="sign-lines">
                    <span>Name</span>
                    <span>Date</span>
                  </div>
                  <div className="sign-lines">
                    <span>Corrections</span>
                  </div>
                  <div className="write-in" aria-hidden="true" />
                </section>
              </div>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td>
              <div className="sheet-end" />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
