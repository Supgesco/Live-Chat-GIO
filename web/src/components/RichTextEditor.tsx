import React, { useCallback, useEffect, useRef, useState } from 'react';
import { extractPlainText, sanitizeChatHtml, toEditorHtml } from '@/utils/safeHtml';

interface RichTextEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  onSubmitShortcut?: () => void;
  onEscape?: () => void;
  autoFocus?: boolean;
  minHeightClass?: string;
  variant?: 'default' | 'bubble';
  hasError?: boolean;
}

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
  heading: boolean;
  quote: boolean;
  mark: boolean;
  code: boolean;
}

const EMPTY_FORMATS: ActiveFormats = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  ul: false,
  ol: false,
  heading: false,
  quote: false,
  mark: false,
  code: false,
};

function findAncestorTag(
  node: Node | null,
  root: HTMLElement | null,
  tags: string[]
): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const el = current as HTMLElement;
      if (tags.includes(el.tagName.toLowerCase())) {
        return el;
      }
    }
    current = current.parentNode;
  }
  return null;
}

function unwrapDomElement(el: HTMLElement): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
}

/**
 * Editor de texto formatado visual (WYSIWYG): aplica negrito, itálico, sublinhado,
 * tachado, subtítulo, listas, citação, destaque, monoespaçado e links diretamente no texto,
 * sem exibir código ou tags ao usuário.
 */
export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'Escreva sua mensagem formatada…',
  onSubmitShortcut,
  onEscape,
  autoFocus = false,
  minHeightClass = 'min-h-[84px]',
  variant = 'default',
  hasError = false,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>('');
  const savedRangeRef = useRef<Range | null>(null);

  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(EMPTY_FORMATS);
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [isEmpty, setIsEmpty] = useState(() => extractPlainText(value) === '');

  const isBubble = variant === 'bubble';

  // Sincroniza valor externo (montagem inicial, limpeza após envio ou troca de conversa) sem quebrar o cursor
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;

    const nextHtml = toEditorHtml(value);
    el.innerHTML = nextHtml;
    lastEmittedRef.current = value;
    setIsEmpty(extractPlainText(nextHtml) === '');
    if (!nextHtml) {
      setActiveFormats(EMPTY_FORMATS);
    }
  }, [value]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    // Move o cursor para o fim do conteúdo ao iniciar edição
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [autoFocus]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const rawHtml = el.innerHTML;
    const plain = extractPlainText(rawHtml);
    if (!plain) {
      lastEmittedRef.current = '';
      setIsEmpty(true);
      onChange('');
      return;
    }
    const clean = sanitizeChatHtml(rawHtml);
    lastEmittedRef.current = clean;
    setIsEmpty(false);
    onChange(clean);
  }, [onChange]);

  const refreshActiveFormats = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) {
      setActiveFormats(EMPTY_FORMATS);
      return;
    }

    const anchor = sel.anchorNode;
    if (!anchor || !el.contains(anchor)) {
      return;
    }

    const query = (cmd: string) => {
      try {
        return document.queryCommandState(cmd);
      } catch {
        return false;
      }
    };

    setActiveFormats({
      bold: query('bold'),
      italic: query('italic'),
      underline: query('underline'),
      strike: query('strikeThrough'),
      ul: query('insertUnorderedList'),
      ol: query('insertOrderedList'),
      heading: Boolean(findAncestorTag(anchor, el, ['h3', 'h4'])),
      quote: Boolean(findAncestorTag(anchor, el, ['blockquote'])),
      mark: Boolean(findAncestorTag(anchor, el, ['mark'])),
      code: Boolean(findAncestorTag(anchor, el, ['code'])),
    });
  }, []);

  const ensureFocusInsideEditor = () => {
    const el = editorRef.current;
    if (!el) return null;
    if (document.activeElement !== el) {
      el.focus();
    }
    const sel = window.getSelection();
    if (!sel) return null;
    if (sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    return sel;
  };

  const execSimpleCommand = (command: string, valueArg?: string) => {
    const sel = ensureFocusInsideEditor();
    if (!sel) return;
    try {
      document.execCommand('styleWithCSS', false, 'false');
    } catch {
      // Alguns navegadores ignoram styleWithCSS
    }
    document.execCommand(command, false, valueArg);
    emitChange();
    refreshActiveFormats();
  };

  const toggleBlockTag = (tag: 'h4' | 'blockquote') => {
    const el = editorRef.current;
    const sel = ensureFocusInsideEditor();
    if (!el || !sel) return;

    const existing = findAncestorTag(
      sel.anchorNode,
      el,
      tag === 'h4' ? ['h3', 'h4'] : ['blockquote']
    );
    if (existing) {
      document.execCommand('formatBlock', false, 'p');
    } else {
      document.execCommand('formatBlock', false, tag);
    }
    emitChange();
    refreshActiveFormats();
  };

  const toggleInlineWrapper = (tag: 'mark' | 'code', placeholderText: string) => {
    const el = editorRef.current;
    const sel = ensureFocusInsideEditor();
    if (!el || !sel || sel.rangeCount === 0) return;

    const existing = findAncestorTag(sel.anchorNode, el, [tag]);
    if (existing) {
      unwrapDomElement(existing);
      emitChange();
      refreshActiveFormats();
      return;
    }

    const range = sel.getRangeAt(0);
    const wrapper = document.createElement(tag);

    if (range.collapsed) {
      wrapper.textContent = placeholderText;
      range.insertNode(wrapper);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(wrapper);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    } else {
      const fragment = range.extractContents();
      wrapper.appendChild(fragment);
      range.insertNode(wrapper);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(wrapper);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }

    emitChange();
    refreshActiveFormats();
  };

  const handleClearFormatting = () => {
    const el = editorRef.current;
    const sel = ensureFocusInsideEditor();
    if (!el || !sel) return;

    document.execCommand('removeFormat', false);
    const block = findAncestorTag(sel.anchorNode, el, ['h3', 'h4', 'blockquote', 'mark', 'code']);
    if (block) {
      unwrapDomElement(block);
    }
    emitChange();
    refreshActiveFormats();
  };

  const handleOpenLinkBar = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (el && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    setLinkUrl('https://');
    setLinkBarOpen((open) => !open);
  };

  const handleInsertLink = () => {
    const raw = linkUrl.trim();
    if (!raw || raw === 'https://' || raw === 'http://') return;

    const normalized = /^(https?:\/\/|mailto:)/i.test(raw) ? raw : `https://${raw}`;
    const el = editorRef.current;
    if (!el) return;

    el.focus();
    const sel = window.getSelection();
    if (!sel) return;

    let range: Range;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
      range = savedRangeRef.current;
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    const anchor = document.createElement('a');
    anchor.href = normalized;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';

    if (range.collapsed) {
      anchor.textContent = normalized.replace(/^https?:\/\//i, '');
      range.insertNode(anchor);
    } else {
      const fragment = range.extractContents();
      anchor.appendChild(fragment);
      range.insertNode(anchor);
    }

    // Coloca o cursor logo após o link inserido com um espaço
    const spacer = document.createTextNode('\u00A0');
    anchor.parentNode?.insertBefore(spacer, anchor.nextSibling);
    const afterRange = document.createRange();
    afterRange.setStartAfter(spacer);
    afterRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(afterRange);

    savedRangeRef.current = null;
    setLinkBarOpen(false);
    setLinkUrl('https://');
    emitChange();
    refreshActiveFormats();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const htmlData = e.clipboardData.getData('text/html');
    const textData = e.clipboardData.getData('text/plain');

    if (htmlData) {
      const clean = sanitizeChatHtml(htmlData);
      if (clean) {
        document.execCommand('insertHTML', false, clean);
        emitChange();
        refreshActiveFormats();
        return;
      }
    }

    if (textData) {
      document.execCommand('insertText', false, textData);
      emitChange();
      refreshActiveFormats();
    }
  };

  const toolbarBoxClass = isBubble
    ? 'rounded-xl border border-white/20 bg-white/10 p-1.5'
    : 'rounded-t-xl border-b border-slate-200/80 bg-slate-100/80 px-2 py-1.5 dark:border-slate-700/80 dark:bg-[#151d2d]';

  const btnBase = isBubble
    ? 'inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold text-white/95 transition hover:bg-white/20 cursor-pointer'
    : 'inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-white hover:text-[#005a92] hover:shadow-2xs dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-sky-300 cursor-pointer';

  const btnActive = isBubble
    ? 'bg-white text-slate-900 hover:bg-white'
    : 'bg-[#005a92] text-white shadow-2xs hover:bg-[#075f9a] hover:text-white dark:bg-sky-600 dark:text-white dark:hover:bg-sky-500';

  const editorBoxClass = isBubble
    ? `gio-richtext chat-html ${minHeightClass} max-h-60 w-full overflow-y-auto rounded-xl border border-white/30 bg-white p-3.5 text-sm leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100`
    : `gio-richtext chat-html ${minHeightClass} max-h-48 w-full overflow-y-auto px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 focus:outline-none dark:text-slate-100 sm:text-[13.5px]`;

  const toolbarButtons = (
    <div className={toolbarBoxClass}>
      <div className="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          title="Negrito (Ctrl+B)"
          aria-pressed={activeFormats.bold}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execSimpleCommand('bold')}
          className={`${btnBase} ${activeFormats.bold ? btnActive : ''}`}
        >
          <span className="font-extrabold">B</span>
        </button>

        <button
          type="button"
          title="Itálico (Ctrl+I)"
          aria-pressed={activeFormats.italic}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execSimpleCommand('italic')}
          className={`${btnBase} ${activeFormats.italic ? btnActive : ''}`}
        >
          <span className="font-serif italic">I</span>
        </button>

        <button
          type="button"
          title="Sublinhado (Ctrl+U)"
          aria-pressed={activeFormats.underline}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execSimpleCommand('underline')}
          className={`${btnBase} ${activeFormats.underline ? btnActive : ''}`}
        >
          <span className="underline">U</span>
        </button>

        <button
          type="button"
          title="Tachado"
          aria-pressed={activeFormats.strike}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execSimpleCommand('strikeThrough')}
          className={`${btnBase} ${activeFormats.strike ? btnActive : ''}`}
        >
          <span className="line-through">S</span>
        </button>

        <span
          className={`mx-0.5 h-4 w-px ${isBubble ? 'bg-white/25' : 'bg-slate-300 dark:bg-slate-700'}`}
          aria-hidden="true"
        />

        <button
          type="button"
          title="Subtítulo"
          aria-pressed={activeFormats.heading}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleBlockTag('h4')}
          className={`${btnBase} ${activeFormats.heading ? btnActive : ''}`}
        >
          <span className="text-[10.5px] font-extrabold">H</span>
        </button>

        <button
          type="button"
          title="Lista com marcadores"
          aria-pressed={activeFormats.ul}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execSimpleCommand('insertUnorderedList')}
          className={`${btnBase} ${activeFormats.ul ? btnActive : ''}`}
        >
          <i className="bi bi-list-ul text-xs" />
        </button>

        <button
          type="button"
          title="Lista numerada"
          aria-pressed={activeFormats.ol}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execSimpleCommand('insertOrderedList')}
          className={`${btnBase} ${activeFormats.ol ? btnActive : ''}`}
        >
          <i className="bi bi-list-ol text-xs" />
        </button>

        <button
          type="button"
          title="Citação"
          aria-pressed={activeFormats.quote}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleBlockTag('blockquote')}
          className={`${btnBase} ${activeFormats.quote ? btnActive : ''}`}
        >
          <i className="bi bi-quote text-xs" />
        </button>

        <span
          className={`mx-0.5 h-4 w-px ${isBubble ? 'bg-white/25' : 'bg-slate-300 dark:bg-slate-700'}`}
          aria-hidden="true"
        />

        <button
          type="button"
          title="Destacar trecho"
          aria-pressed={activeFormats.mark}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleInlineWrapper('mark', 'destaque')}
          className={`${btnBase} ${activeFormats.mark ? btnActive : ''}`}
        >
          <i className="bi bi-highlighter text-xs" />
        </button>

        <button
          type="button"
          title="Texto monoespaçado"
          aria-pressed={activeFormats.code}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleInlineWrapper('code', 'texto')}
          className={`${btnBase} ${activeFormats.code ? btnActive : ''}`}
        >
          <i className="bi bi-terminal text-xs" />
        </button>

        <button
          type="button"
          title="Inserir link"
          aria-pressed={linkBarOpen}
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleOpenLinkBar}
          className={`${btnBase} ${linkBarOpen ? btnActive : ''}`}
        >
          <i className="bi bi-link-45deg text-sm" />
        </button>

        <button
          type="button"
          title="Limpar formatação"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleClearFormatting}
          className={btnBase}
        >
          <i className="bi bi-eraser text-xs" />
        </button>
      </div>

      {linkBarOpen && (
        <div
          className={`mt-1.5 flex flex-wrap items-center gap-1.5 border-t pt-1.5 ${
            isBubble ? 'border-white/20' : 'border-slate-200/80 dark:border-slate-700/80'
          }`}
        >
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleInsertLink();
              } else if (e.key === 'Escape') {
                setLinkBarOpen(false);
              }
            }}
            placeholder="https://exemplo.rj.gov.br"
            className="h-7 min-w-[170px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleInsertLink}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#005a92] px-2.5 text-[10.5px] font-bold text-white transition hover:bg-[#075f9a] cursor-pointer"
          >
            <i className="bi bi-check-lg" />
            <span>Inserir</span>
          </button>
          <button
            type="button"
            onClick={() => setLinkBarOpen(false)}
            className={`inline-flex h-7 items-center rounded-lg px-2 text-[10.5px] font-semibold transition cursor-pointer ${
              isBubble
                ? 'text-white/85 hover:bg-white/15'
                : 'text-slate-500 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Cancelar
          </button>
        </div>
      )}
    </div>
  );

  const editableArea = (
    <div className="relative">
      {isEmpty && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-3.5 top-2.5 select-none text-xs sm:text-[13px] ${
            isBubble ? 'text-slate-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          {placeholder}
        </span>
      )}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        onInput={emitChange}
        onPaste={handlePaste}
        onKeyUp={refreshActiveFormats}
        onMouseUp={refreshActiveFormats}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && onSubmitShortcut) {
            e.preventDefault();
            onSubmitShortcut();
          } else if (e.key === 'Escape' && onEscape) {
            e.preventDefault();
            onEscape();
          }
        }}
        className={editorBoxClass}
      />
    </div>
  );

  if (isBubble) {
    return (
      <div className="space-y-2.5">
        {toolbarButtons}
        {editableArea}
      </div>
    );
  }

  return (
    <div
      className={[
        'min-w-0 flex-1 overflow-hidden rounded-xl border bg-white transition focus-within:ring-2 dark:bg-[#1a2234]',
        hasError
          ? 'border-red-500 ring-2 ring-red-500/20 focus-within:border-red-500 focus-within:ring-red-500/20 dark:border-red-500'
          : 'border-slate-200/90 focus-within:border-[#005a92] focus-within:ring-[#005a92]/20 dark:border-slate-700 dark:focus-within:border-sky-500',
      ].join(' ')}
    >
      {toolbarButtons}
      {editableArea}
    </div>
  );
};
