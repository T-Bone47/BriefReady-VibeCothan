import { useState, type ReactNode } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';

type Action = { name: string; icon: ReactNode; run: () => void };
export function QuickActions({ actions }: { actions: Action[] }) {
  const [query, filter] = useState('');
  const [active, select] = useState(0);
  const options = actions.filter((item) => item.name.toLowerCase().includes(query.toLowerCase().trim()));
  function move(i: number) {
    const next = (i + options.length) % options.length;
    select(next);
    document.getElementById('cmd-' + next)?.scrollIntoView({ block: 'nearest' });
  }
  return (
    <div className="command">
      <label>
        <Search />
        <input
          autoFocus
          role="combobox"
          aria-label="Search actions"
          aria-controls="commands"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={options.length ? 'cmd-' + active : undefined}
          placeholder="Find an action…"
          value={query}
          onChange={(e) => {
            filter(e.target.value);
            select(0);
            document.getElementById('commands')?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (!options.length || e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              options[active].run();
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              move(active + (e.key === 'ArrowDown' ? 1 : -1));
            }
          }}
        />
      </label>
      <div role="listbox" aria-label="Actions" id="commands">
        {options.map((item, i) => (
          <button
            tabIndex={-1}
            type="button"
            role="option"
            aria-selected={active === i}
            id={'cmd-' + i}
            key={item.name}
            onMouseMove={() => select(i)}
            onClick={item.run}
          >
            {item.icon}
            {item.name}
            {active === i && <CornerDownLeft />}
          </button>
        ))}
      </div>
      {!options.length && <p role="status">No matching actions. Try “brief” or “save”.</p>}
      <small>Use ↑ ↓ to choose, Enter to open or Esc to close.</small>
    </div>
  );
}
