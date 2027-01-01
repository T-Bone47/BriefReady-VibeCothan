import { useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle, RotateCcw } from 'lucide-react';
import type { Paper } from './downloadBrief';

export function PdfControls({
  title,
  paper,
  setPaper,
}: {
  title: string;
  paper: Paper;
  setPaper: (size: Paper) => void;
}) {
  const [progress, setProgress] = useState('');
  const [failure, setFailure] = useState('');
  const [url, setUrl] = useState('');
  const task = useRef<AbortController>();
  const stem = title.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '');
  const filename = (stem || 'BriefReady') + '-project-brief.pdf';

  useEffect(() => () => task.current?.abort(), []);
  useEffect(
    () => () => {
      // Leave the browser time to start a save if the dialog closes immediately.
      if (url) setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    [url],
  );

  function startDownload(href: string) {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
  }

  async function save() {
    if (task.current) return;
    if (url) return startDownload(url);
    const job = new AbortController();
    task.current = job;
    const retry = !!failure;
    setProgress('Preparing the brief…');
    setFailure('');
    const timeout = window.setTimeout(() => {
      job.abort();
      task.current = undefined;
      setProgress('');
      setFailure('PDF preparation timed out.');
    }, 20000);
    job.signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
    try {
      const copy = document
        .querySelector('.printing .client-sheet')!
        .cloneNode(true) as HTMLElement;
      const { createBriefPdf } = await import('./downloadBrief');
      const file = await createBriefPdf(copy, paper, job.signal, setProgress, retry ? 2 : 3);
      if (job.signal.aborted) return;
      const href = URL.createObjectURL(file);
      setUrl(href);
      startDownload(href);
    } catch {
      if (!job.signal.aborted) setFailure('Could not prepare this PDF.');
    } finally {
      clearTimeout(timeout);
      if (task.current === job) {
        task.current = undefined;
        setProgress('');
      }
    }
  }

  return (
    <div className="pdf-action">
      <div className="pdf-controls">
        <select
          aria-label="PDF paper size"
          value={paper}
          disabled={!!progress}
          onChange={(e) => {
            setUrl('');
            setFailure('');
            setPaper(e.target.value === 'Letter' ? 'Letter' : 'A4');
          }}
        >
          <option>A4</option>
          <option>Letter</option>
        </select>
        <button className="primary" disabled={!!progress} aria-busy={!!progress} onClick={save}>
          {progress ? <LoaderCircle className="spin" /> : failure ? <RotateCcw /> : <Download />}
          {progress ? 'Preparing…' : failure ? 'Retry PDF' : 'Download PDF'}
        </button>
      </div>
      <div className="pdf-state" role="status">
        {progress ||
          (url && (
            <>
              PDF ready ·{' '}
              <a href={url} download={filename}>
                Save again
              </a>
            </>
          ))}
      </div>
      {failure && (
        <div role="alert" className="pdf-error">
          {failure} Retry with less memory or{' '}
          <button className="link" onClick={() => window.print()}>
            use Print
          </button>
          .
        </div>
      )}
    </div>
  );
}
