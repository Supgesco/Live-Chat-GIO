/**
 * Sanitizador interno estrito (allowlist) no cliente, espelhando HtmlSanitizerService do backend.
 * Garante renderização segura contra XSS e preserva formatação visual (negrito, itálico,
 * sublinhado, tachado, subtítulos, listas, citações, destaques, código e links).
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

function replaceTagName(doc: Document, el: Element, newTag: string): Element {
  const replacement = doc.createElement(newTag);
  while (el.firstChild) {
    replacement.appendChild(el.firstChild);
  }
  el.parentNode?.replaceChild(replacement, el);
  return replacement;
}

function sanitizeNodeChildren(doc: Document, parent: Node): void {
  const children = Array.from(parent.childNodes);

  for (const node of children) {
    if (node.nodeType === Node.COMMENT_NODE) {
      parent.removeChild(node);
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }

    let el = node as Element;
    let tag = el.tagName.toLowerCase();

    if (DROP_WITH_CONTENT_TAGS.has(tag)) {
      parent.removeChild(el);
      continue;
    }

    // Normaliza <strike> gerado por execCommand('strikeThrough') para <s>
    if (tag === 'strike') {
      el = replaceTagName(doc, el, 's');
      tag = 's';
    }

    sanitizeNodeChildren(doc, el);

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

    // Converte estilos inline de formatação gerados pelo navegador em tags semânticas antes de remover style
    const inlineStyle = (el.getAttribute('style') ?? '').toLowerCase();
    const hasBoldStyle =
      tag === 'span' && /font-weight\s*:\s*(bold|[6-9]00)/.test(inlineStyle);
    const hasItalicStyle = tag === 'span' && /font-style\s*:\s*italic/.test(inlineStyle);
    const hasUnderlineStyle =
      tag === 'span' && /text-decoration[^;]*underline/.test(inlineStyle);
    const hasStrikeStyle =
      tag === 'span' && /text-decoration[^;]*line-through/.test(inlineStyle);

    for (const attr of Array.from(el.attributes)) {
      el.removeAttribute(attr.name);
    }

    if (tag === 'span' && (hasBoldStyle || hasItalicStyle || hasUnderlineStyle || hasStrikeStyle)) {
      const wrappers: string[] = [];
      if (hasBoldStyle) wrappers.push('b');
      if (hasItalicStyle) wrappers.push('i');
      if (hasUnderlineStyle) wrappers.push('u');
      if (hasStrikeStyle) wrappers.push('s');

      let outer: Element | null = null;
      let inner: Element | null = null;
      for (const wTag of wrappers) {
        const created = doc.createElement(wTag);
        if (!outer) {
          outer = created;
        } else if (inner) {
          inner.appendChild(created);
        }
        inner = created;
      }
      if (outer && inner && el.parentNode) {
        while (el.firstChild) {
          inner.appendChild(el.firstChild);
        }
        el.parentNode.replaceChild(outer, el);
        continue;
      }
    }

    if (tag === 'span') {
      unwrapElement(el);
      continue;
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

  sanitizeNodeChildren(doc, root);
  return root.innerHTML.trim();
}

/**
 * Converte texto puro (com quebras de linha) ou conteúdo já formatado em HTML limpo para o editor visual.
 */
export function toEditorHtml(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (containsHtmlMarkup(trimmed)) {
    return sanitizeChatHtml(trimmed);
  }
  return escapeHtmlFallback(trimmed).replace(/\r?\n/g, '<br>');
}

/**
 * Extrai texto limpo sem marcações para verificar se o editor visual está realmente vazio.
 */
export function extractPlainText(html: string): string {
  if (!html.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '').trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  return (doc.body.textContent ?? '').replace(/\u00a0/g, ' ').trim();
}
