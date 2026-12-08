/**
 * Sanitizador HTML estrito (allowlist) no cliente, espelhando HtmlSanitizerService do backend.
 * Garante renderização segura contra XSS e helpers de inserção de formatação HTML no chat.
 */

const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'del',
  'br',
  'p',
  'div',
  'ul',
  'ol',
  'li',
  'blockquote',
  'code',
  'pre',
  'mark',
  'span',
  'a',
  'h3',
  'h4',
]);

const DROP_WITH_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'svg',
  'math',
  'meta',
  'link',
  'base',
  'head',
  'title',
  'template',
  'noscript',
  'img',
  'video',
  'audio',
  'source',
  'canvas',
  'applet',
]);

const HTML_TAG_REGEX = /<\/?[a-z][a-z0-9]*(?:\s[^>]*)?>|<!--/i;
const SAFE_HREF_REGEX = /^(https?:\/\/|mailto:)/i;

export function containsHtmlMarkup(value: string): boolean {
  return HTML_TAG_REGEX.test(value);
}

function escapeHtmlFallback(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function unwrapElement(el: Element): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
}

function sanitizeNodeChildren(parent: Node): void {
  const children = Array.from(parent.childNodes);

  for (const node of children) {
    if (node.nodeType === Node.COMMENT_NODE) {
      parent.removeChild(node);
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (DROP_WITH_CONTENT_TAGS.has(tag)) {
      parent.removeChild(el);
      continue;
    }

    sanitizeNodeChildren(el);

    if (!ALLOWED_TAGS.has(tag)) {
      unwrapElement(el);
      continue;
    }

    let validHref: string | null = null;
    if (tag === 'a' && el.hasAttribute('href')) {
      const candidate = (el.getAttribute('href') ?? '').trim();
      const cleaned = candidate.replace(/[\x00-\x20\x7f]+/g, '');
      if (SAFE_HREF_REGEX.test(cleaned)) {
        validHref = candidate;
      }
    }

    for (const attr of Array.from(el.attributes)) {
      el.removeAttribute(attr.name);
    }

    if (tag === 'a') {
      if (!validHref) {
        unwrapElement(el);
        continue;
      }
      el.setAttribute('href', validHref);
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  }
}

export function sanitizeChatHtml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  if (typeof DOMParser === 'undefined') {
    return escapeHtmlFallback(trimmed);
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${trimmed}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) {
    return escapeHtmlFallback(trimmed);
  }

  sanitizeNodeChildren(root);
  return root.innerHTML.trim();
}

export type HtmlFormatAction =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'heading'
  | 'list'
  | 'olist'
  | 'quote'
  | 'mark'
  | 'code'
  | 'link'
  | 'br';

export interface HtmlFormatResult {
  value: string;
  cursorStart: number;
  cursorEnd: number;
}

export function applyHtmlFormat(
  text: string,
  start: number,
  end: number,
  action: HtmlFormatAction,
  linkUrl?: string
): HtmlFormatResult {
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  const wrap = (openTag: string, closeTag: string, placeholder: string): HtmlFormatResult => {
    const inner = selected || placeholder;
    const inserted = `${openTag}${inner}${closeTag}`;
    const value = `${before}${inserted}${after}`;
    const cursorStart = before.length + openTag.length;
    const cursorEnd = cursorStart + inner.length;
    return { value, cursorStart, cursorEnd };
  };

  switch (action) {
    case 'bold':
      return wrap('<b>', '</b>', 'negrito');
    case 'italic':
      return wrap('<i>', '</i>', 'itálico');
    case 'underline':
      return wrap('<u>', '</u>', 'sublinhado');
    case 'strike':
      return wrap('<s>', '</s>', 'tachado');
    case 'heading':
      return wrap('<h4>', '</h4>', 'Título da seção');
    case 'quote':
      return wrap('<blockquote>', '</blockquote>', 'Citação ou despacho');
    case 'mark':
      return wrap('<mark>', '</mark>', 'destaque');
    case 'code':
      return wrap('<code>', '</code>', 'código');
    case 'br': {
      const inserted = '<br>\n';
      const value = `${before}${selected}${inserted}${after}`;
      const pos = before.length + selected.length + inserted.length;
      return { value, cursorStart: pos, cursorEnd: pos };
    }
    case 'list':
    case 'olist': {
      const tag = action === 'olist' ? 'ol' : 'ul';
      const lines = selected
        ? selected
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
        : ['Item 1', 'Item 2'];
      const items = lines.map((l) => `  <li>${l}</li>`).join('\n');
      const open = `<${tag}>\n`;
      const close = `\n</${tag}>`;
      const value = `${before}${open}${items}${close}${after}`;
      const cursorStart = before.length + open.length + 6;
      const cursorEnd = cursorStart + lines[0].length;
      return { value, cursorStart, cursorEnd };
    }
    case 'link': {
      const rawUrl = (linkUrl ?? '').trim() || 'https://';
      const normalizedUrl = SAFE_HREF_REGEX.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const safeAttr = normalizedUrl.replace(/"/g, '&quot;');
      const label = selected || 'Texto do link';
      const openTag = `<a href="${safeAttr}">`;
      const closeTag = '</a>';
      const value = `${before}${openTag}${label}${closeTag}${after}`;
      const cursorStart = before.length + openTag.length;
      const cursorEnd = cursorStart + label.length;
      return { value, cursorStart, cursorEnd };
    }
  }
}
