import { useEffect, useRef, useState } from 'react';
import { Check, Focus, SlidersHorizontal } from 'lucide-react';

export const preferenceKey = 'vibecothan.appearance.v1';
export const desks = ['Day', 'Night', 'Minimal'] as const;
type Desk = (typeof desks)[number];
type Preferences = { desk: Desk; focus: boolean; blueprint: boolean };
const defaults: Preferences = { desk: 'Day', focus: false, blueprint: true };

function readPreferences(): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(preferenceKey) || '{}');
    return {
      desk: desks.includes(value.desk) ? value.desk : 'Day',
      focus: value.focus === true,
      blueprint: value.blueprint !== false,
    };
  } catch {
    return defaults;
  }
}

export function useAppearance() {
  const [preferences, set] = useState(readPreferences);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(preferences));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }, [preferences]);
  function change(patch: Partial<Preferences>) {
    set((previous) => ({ ...previous, ...patch }));
  }
  return { preferences, change, temporary };
}

export function Appearance({ preferences, change, temporary }: ReturnType<typeof useAppearance>) {
  const { desk, focus, blueprint } = preferences;
  return (
    <div className="appearance">
      <fieldset>
        <legend>Workspace</legend>
        <div className="swatches">
          {desks.map((d) => (
            <button
              key={d}
              className="swatch"
              data-desk={d}
              aria-pressed={desk === d}
              onClick={() => change({ desk: d })}
            >
              <i aria-hidden="true" />
              <span>
                {d}
                {desk === d && <Check />}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Client message</legend>
        <div className="paper-choices">
          <button aria-pressed={blueprint} onClick={() => change({ blueprint: true })}>
            Blueprint
          </button>
          <button aria-pressed={!blueprint} onClick={() => change({ blueprint: false })}>
            Illustrated letter
          </button>
        </div>
      </fieldset>
      <button
        className="focus-switch"
        role="switch"
        aria-checked={focus}
        onClick={() => change({ focus: !focus })}
      >
        <Focus /> Focus mode <i aria-hidden="true" />
      </button>
      <small>
        Hide illustrations and give Questions and Brief more space. You can still check the original
        evidence.
      </small>
      <div className="line">
        <small role="status">
          {temporary ? 'Preferences last until you close this page.' : 'Saved in this browser.'}
        </small>
        <button className="link" onClick={() => change(defaults)}>
          Reset
        </button>
      </div>
    </div>
  );
}

export function DeskLamp({
  on,
  toggle,
  settings,
}: {
  on: boolean;
  toggle: () => void;
  settings: () => void;
}) {
  const drag = useRef<{ id: number; y: number; distance: number }>();
  const ignoreClick = useRef(false);
  function release(e: React.PointerEvent<HTMLButtonElement>, cancelled = false) {
    const active = drag.current;
    if (!active || e.pointerId !== active.id) return;
    drag.current = undefined;
    const lamp = e.currentTarget;
    lamp.removeAttribute('data-pulling');
    lamp.style.removeProperty('--pull');
    lamp.style.removeProperty('--stretch');
    ignoreClick.current = cancelled || active.distance > 5;
    if (!cancelled && active.distance >= 24) toggle();
  }
  return (
    <div className="lighting">
      <button
        className="lamp"
        aria-label="Desk lamp"
        aria-pressed={on}
        title={'Click or pull to switch to ' + (on ? 'Night' : 'Day')}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          ignoreClick.current = false;
          drag.current = { id: e.pointerId, y: e.clientY, distance: 0 };
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.dataset.pulling = 'true';
        }}
        onPointerMove={(e) => {
          const active = drag.current;
          if (!active || active.id !== e.pointerId) return;
          active.distance = Math.max(0, Math.min(38, e.clientY - active.y));
          e.currentTarget.style.setProperty('--pull', active.distance + 'px');
          e.currentTarget.style.setProperty('--stretch', String(1 + active.distance / 39));
        }}
        onPointerCancel={(e) => release(e, true)}
        onLostPointerCapture={(e) => release(e, true)}
        onPointerUp={(e) => release(e)}
        onClick={(e) => {
          if (!ignoreClick.current || e.detail === 0) toggle();
          ignoreClick.current = false;
        }}
      >
        <svg viewBox="0 0 52 62" fill="none" aria-hidden="true">
          <path d="M22 0v14M22 13h21" stroke="var(--brass)" strokeWidth="1.6" />
          <g className="shade" key={String(on)}>
            <circle
              cx="22"
              cy="32"
              r="7.4"
              fill="var(--bulb)"
              stroke="var(--brass)"
              strokeWidth="1.5"
            />
            <rect x="17" y="10" width="10" height="10" rx="3" fill="var(--brass)" />
            <path
              d="M6 31Q7 16 22 16Q37 16 38 31Z"
              fill="#33508a"
              stroke="var(--brass)"
              strokeWidth="1.6"
            />
            <path d="M12 26Q14 21 19 20" stroke="#adcaff" strokeLinecap="round" />
            {on && <path d="M22 43v6m-10-9-4 4m24-4 4 4" stroke="#ffda86" strokeLinecap="round" />}
          </g>
          <path className="thread" d="M43 13v39" stroke="var(--brass)" strokeWidth="1.5" />
          <circle className="pull" cx="43" cy="52" r="4" fill="var(--brass)" />
        </svg>
      </button>
      <button
        className="desk-settings"
        aria-label="Appearance"
        title="Appearance and focus mode"
        onClick={settings}
      >
        <SlidersHorizontal />
      </button>
    </div>
  );
}
