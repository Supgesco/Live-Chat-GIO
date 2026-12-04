import React, { useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';

const STORAGE_KEY = 'sidebar-dark-mode';

function readCurrentTheme(): boolean {
  if (typeof window === 'undefined') return false;
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved !== null) return saved === 'true';
  return document.documentElement.classList.contains('dark');
}

function applyThemeDom(dark: boolean): void {
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  localStorage.setItem(STORAGE_KEY, String(dark));
}

interface BotaoTemaProps {
  expandida?: boolean;
  modoEscuro: boolean;
  onTrocar: (novoValor: boolean) => void;
}

/**
 * Botão de alternância de tema idêntico ao GIO (View Transitions API + flushSync).
 */
export const BotaoTema: React.FC<BotaoTemaProps> = ({
  expandida = true,
  modoEscuro,
  onTrocar,
}) => {
  const emAndamento = useRef(false);

  const handleClick = useCallback(() => {
    if (emAndamento.current) return;
    emAndamento.current = true;

    const proximo = !readCurrentTheme();

    const doTransicao = () => {
      flushSync(() => {
        applyThemeDom(proximo);
        onTrocar(proximo);
      });
    };

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (typeof document !== 'undefined' && typeof doc.startViewTransition === 'function') {
      doc.startViewTransition(doTransicao).finished.finally(() => {
        emAndamento.current = false;
      });
    } else {
      applyThemeDom(proximo);
      onTrocar(proximo);
      emAndamento.current = false;
    }
  }, [onTrocar]);

  const label = modoEscuro ? 'Modo claro' : 'Modo escuro';

  return (
    <button
      type="button"
      onClick={handleClick}
      title={!expandida ? label : undefined}
      aria-label={label}
      className={[
        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400',
        'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
        'dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white',
        !expandida && 'justify-center px-0',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="tema-icone-btn relative flex h-5 w-5 shrink-0 items-center justify-center">
        <span className="absolute inset-0 flex items-center justify-center">
          {modoEscuro ? (
            <i className="bi bi-sun-fill text-base text-amber-400" />
          ) : (
            <i className="bi bi-moon-stars-fill text-base text-[#005a92]" />
          )}
        </span>
      </span>
      {expandida && <span className="truncate">{label}</span>}
    </button>
  );
};
