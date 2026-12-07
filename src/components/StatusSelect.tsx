import { useState } from 'react';

const STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];

/** Saves the new status as soon as it is chosen, without reloading the page. */
export default function StatusSelect({ id, status }: { id: number; status: string }) {
  const [value, setValue] = useState(status);
  const [note, setNote] = useState('');

  async function change(next: string) {
    const previous = value;
    setValue(next);
    setNote('Saving…');
    try {
      const response = await fetch('/api/admin/post-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: next }),
      });
      if (!response.ok) throw new Error('failed');
      setNote('Saved ✓');
    } catch {
      setValue(previous);
      setNote('Could not save');
    }
  }

  return (
    <>
      <select aria-label="Status" value={value} onChange={(e) => change(e.target.value)}>
        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <span className="hint" role="status" aria-live="polite"> {note}</span>
    </>
  );
}
