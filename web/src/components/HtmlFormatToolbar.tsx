import React, { useState } from 'react';
import { applyHtmlFormat, type HtmlFormatAction } from '@/utils/safeHtml';

interface HtmlFormatToolbarProps {
  value: string;
  onChange: (nextValue: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  previewOpen?: boolean;
  onTogglePreview?: () => void;
  variant?: 'default' | 'bubble';
}

interface FormatButtonDef {
  action: Exclude<HtmlFormatAction, 'link'>;
  title: string;
  label: React.ReactNode;
}

const FORMAT_BUTTONS: FormatButtonDef[] = [
  { action: 'bold', title: 'Negrito (<b>)', label: <span className="font-extrabold">B</span> },
  { action: 'italic', title: 'Itálico (<i>)', label: <span className="italic font-serif">I</span> },
  { action: 'underline', title: 'Sublinhado (<u>)', label: <span className="underline">U</span> },
  { action: 'strike', title: 'Tachado (<s>)', label: <span className="line-through">S</span> },
  { action: 'heading', title: 'Subtítulo (<h4>)', label: <span className="text-[10px] font-bold">H</span> },
  { action: 'list', title: 'Lista com marcadores (<ul>)', label: <i className="bi bi-list-ul" /> },
  { action: 'olist', title: 'Lista numerada (<ol>)', label: <i className="bi bi-list-ol" /> },
  { action: 'quote', title: 'Citação (<blockquote>)', label: <i className="bi bi-quote" /> },
  { action: 'mark', title: 'Destaque (<mark>)', label: <i className="bi bi-highlighter" /> },
  { action: 'code', title: 'Código (<code>)', label: <i className="bi bi-code" /> },
  { action: 'br', title: 'Quebra de linha (<br>)', label: <span className="font-mono text-[9.5px]">&lt;br&gt;</span> },
];

export const HtmlFormatToolbar: React.FC<HtmlFormatToolbarProps> = ({
  value,
  onChange,
  textareaRef,
  previewOpen = false,
  onTogglePreview,
  variant = 'default',
}) => {
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [savedRange, setSavedRange] = useState<{ start: number; end: number }>({
    start: value.length,
    end: value.length,
  });

  const isBubble = variant === 'bubble';

  const runFormat = (action: HtmlFormatAction, url?: string, forcedRange?: { start: number; end: number }) => {
    const el = textareaRef.current;
    const start = forcedRange?.start ?? el?.selectionStart ?? value.length;
    const end = forcedRange?.end ?? el?.selectionEnd ?? value.length;
    const result = applyHtmlFormat(value, start, end, action, url);
    onChange(result.value);

    window.requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(result.cursorStart, result.cursorEnd);
    });
  };

  const handleOpenLinkBar = () => {
    const el = textareaRef.current;
    setSavedRange({
      start: el?.selectionStart ?? value.length,
      end: el?.selectionEnd ?? value.length,
    });
    setLinkUrl('https://');
    setLinkBarOpen((open) => !open);
  };

  const handleInsertLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed || trimmed === 'https://' || trimmed === 'http://') return;
    runFormat('link', trimmed, savedRange);
    setLinkBarOpen(false);
    setLinkUrl('https://');
  };

  const containerClass = isBubble
    ? 'rounded-xl border border-white/20 bg-white/10 p-1.5'
    : 'rounded-xl border border-slate-200/90 bg-slate-50/90 p-1.5 dark:border-slate-700/80 dark:bg-[#161e2e]';

  const btnClass = isBubble
    ? 'inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold text-white/95 transition hover:bg-white/20 disabled:opacity-40 cursor-pointer'
    : 'inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-white hover:text-[#005a92] hover:shadow-2xs disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-sky-300 cursor-pointer';

  const activeBtnClass = isBubble
    ? 'bg-white text-slate-900 hover:bg-white'
    : 'bg-[#005a92] text-white hover:bg-[#075f9a] hover:text-white dark:bg-sky-600 dark:text-white';

  return (
    <div className={containerClass}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex flex-wrap items-center gap-0.5">
          {FORMAT_BUTTONS.map((btn) => (
            <button
              key={btn.action}
              type="button"
              disabled={previewOpen}
              title={btn.title}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormat(btn.action)}
              className={btnClass}
            >
              {btn.label}
            </button>
          ))}

          <button
            type="button"
            disabled={previewOpen}
            title="Inserir link (<a href>)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenLinkBar}
            className={`${btnClass} ${linkBarOpen ? activeBtnClass : ''}`}
          >
            <i className="bi bi-link-45deg text-sm" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`hidden text-[10px] sm:inline ${
              isBubble ? 'text-white/75' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            HTML seguro
          </span>
          {onTogglePreview && (
            <button
              type="button"
              onClick={() => {
                setLinkBarOpen(false);
                onTogglePreview();
              }}
              title={previewOpen ? 'Voltar ao editor HTML' : 'Pré-visualizar mensagem formatada'}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[10.5px] font-bold transition cursor-pointer ${
                previewOpen
                  ? activeBtnClass
                  : isBubble
                    ? 'bg-white/15 text-white hover:bg-white/25'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <i className={`bi ${previewOpen ? 'bi-code-slash' : 'bi-eye'}`} />
              <span>{previewOpen ? 'Código HTML' : 'Prévia'}</span>
            </button>
          )}
        </div>
      </div>

      {linkBarOpen && !previewOpen && (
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
            className="h-7 min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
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
};
