import { useMemo, useRef, useState } from 'react';
import { marked } from 'marked';

const STYLE = 'body{font:16px/1.6 system-ui,sans-serif;margin:12px;color:#1b2430}img{max-width:100%}';

/** Markdown box with a toolbar, image upload and a live preview in a sandboxed frame (no scripts run in it). */
export default function PostEditor({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const [note, setNote] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);

  const preview = useMemo(
    () => `<style>${STYLE}</style>${marked.parse(text, { async: false, gfm: true }) as string}`,
    [text],
  );

  function wrap(before: string, after = before, fallback = 'text') {
    const el = box.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const selected = value.slice(a, b) || fallback;
    setText(value.slice(0, a) + before + selected + after + value.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + before.length, a + before.length + selected.length); });
  }

  function line(prefix: string) {
    const el = box.current;
    if (!el) return;
    const start = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1;
    setText(el.value.slice(0, start) + prefix + el.value.slice(start));
  }

  /** Google Form: paste the address from Send > < > Embed HTML (the part inside src="..."). */
  function googleForm() {
    const src = (window.prompt('Paste the Google Form embed address (https://docs.google.com/forms/d/e/.../viewform?embedded=true):') ?? '').trim();
    if (!src) return;
    if (!/^https:\/\/docs\.google\.com\/forms\/d\/(e\/)?[\w-]+\/viewform\?embedded=true$/.test(src)) {
      setNote('That is not a Google Form embed address.');
      return;
    }
    const el = box.current;
    const at = el ? el.selectionStart : text.length;
    setText((t) => t.slice(0, at) + `\n<iframe src="${src}" width="100%" height="900" title="Form"></iframe>\n` + t.slice(at));
    setNote('Form added.');
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setNote('Uploading…');
    const body = new FormData();
    body.append('file', file);
    try {
      const response = await fetch('/api/admin/upload', { method: 'POST', body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Upload failed');
      const el = box.current;
      const at = el ? el.selectionStart : text.length;
      setText((t) => t.slice(0, at) + `\n![](${data.url})\n` + t.slice(at));
      setNote('Image added.');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Upload failed');
    }
  }

  return (
    <div>
      <div className="row" style={{ gap: 6, margin: '8px 0' }}>
        <button type="button" className="ghost" onClick={() => wrap('**')}><b>B</b></button>
        <button type="button" className="ghost" onClick={() => wrap('*')}><i>I</i></button>
        <button type="button" className="ghost" onClick={() => line('## ')}>H2</button>
        <button type="button" className="ghost" onClick={() => line('- ')}>List</button>
        <button type="button" className="ghost" onClick={() => wrap('[', '](https://)', 'link text')}>Link</button>
        <button type="button" className="ghost" onClick={googleForm}>Google Form</button>
        <label className="btn ghost" style={{ margin: 0, fontWeight: 600, cursor: 'pointer' }}>
          Image
          <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        <span className="hint" role="status" aria-live="polite">{note}</span>
      </div>
      <div className="editor-split">
        <textarea ref={box} name="body_md" value={text} onChange={(e) => setText(e.target.value)} aria-label="Lesson text (Markdown)" />
        <iframe className="preview" title="Preview" sandbox="" srcDoc={preview} />
      </div>
    </div>
  );
}
