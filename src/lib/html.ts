import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const VIDEO = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/[\w-]{6,20}|player\.vimeo\.com\/video\/\d+)(\?[\w=&%-]*)?$/;
const GOOGLE_FORM = /^https:\/\/docs\.google\.com\/forms\/d\/(e\/)?[\w-]+\/viewform\?embedded=true$/;

/** Allow-list cleaning for text written in the admin: no scripts, no event handlers, limited iframes. */
export function clean(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'h2', 'h3', 'h4', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'em', 'strong', 'b', 'i', 'u',
      'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption', 'audio', 'iframe', 'span', 'div', 'mark',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      audio: ['src', 'controls', 'preload'],
      iframe: ['src', 'width', 'height', 'title', 'allowfullscreen', 'sandbox', 'loading', 'allow'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
      '*': ['class'],
    },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowedSchemesByTag: { img: ['https'], audio: ['https'] },
    allowProtocolRelative: false,
    allowedIframeHostnames: ['www.youtube-nocookie.com', 'player.vimeo.com', 'docs.google.com'],
    transformTags: {
      a: (tag, attribs) => ({
        tagName: 'a',
        attribs: { ...attribs, rel: 'noopener noreferrer nofollow', ...(attribs.target ? { target: '_blank' } : {}) },
      }),
      iframe: (tag, attribs) => ({
        tagName: 'iframe',
        attribs: {
          ...attribs,
          loading: 'lazy',
          sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox',
        },
      }),
    },
    exclusiveFilter: (frame) => {
      if (frame.tag !== 'iframe') return false;
      const src = frame.attribs.src ?? '';
      return !(VIDEO.test(src) || GOOGLE_FORM.test(src));
    },
  });
}

/** Markdown typed in the admin becomes cleaned HTML, which is what visitors get. */
export function render(markdown: string): string {
  return clean(marked.parse(markdown, { async: false, gfm: true }) as string);
}
