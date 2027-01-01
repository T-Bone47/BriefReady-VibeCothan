import { reviewed, type Fact } from './engine';

// Use only reviewed deliverables. Don't put unrelated client text in filenames.
export function projectName(facts: Fact[]) {
  const names = new Set(
    reviewed(facts)
      .filter((f) => f.topic === 'Deliverable' && f.status === 'Confirmed')
      .map((f) => f.quote.trim().toLowerCase()),
  );
  const first = [...names].slice(0, 2).join(' & ');
  return first ? first[0].toUpperCase() + first.slice(1) : 'Untitled project';
}
