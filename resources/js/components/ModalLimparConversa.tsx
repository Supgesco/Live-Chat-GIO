import React, { useState } from 'react';
import type { Conversation } from '@/types';

interface ModalLimparConversaProps {
  open: boolean;
  conversation: Conversation | null;
  onClose: () => void;
  onConfirmClearMessages: () => Promise<void>;
}

export const ModalLimparConversa: React.FC<ModalLimparConversaProps> = ({
  open,
  conversation,
  onClose,
  onConfirmClearMessages,
}) => {
  const [submitting, setSubmitting] = useState(false);

  if (!open || !conversation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirmClearMessages();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111827] animate-[surgir_0.25s_ease-out_both]">
        <div className="flex items-center justify-between bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <i className="bi bi-eraser-fill text-amber-100" />
            <h3 className="text-sm font-bold">Limpar Mensagens da Conversa</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1 text-white/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <i className="bi bi-x-lg text-xs" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Deseja limpar as mensagens e anexos do atendimento da empresa{' '}
            <strong className="text-slate-900 dark:text-white">{conversation.title}</strong>
            {conversation.protocol ? (
              <>
                {' '}
                (<span className="font-mono">{conversation.protocol}</span>)
              </>
            ) : null}
            ?
          </p>

          <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3 text-[11px] leading-relaxed text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
            <i className="bi bi-info-circle-fill mr-1.5 text-[#005a92] dark:text-sky-400" />
            O protocolo, o setor atual e os dados do contrato GIO permanecem preservados na lista —
            apenas as mensagens serão removidas.
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              <i className={`bi ${submitting ? 'bi-arrow-repeat animate-spin' : 'bi-eraser-fill'}`} />
              <span>{submitting ? 'Limpando…' : 'Limpar Mensagens'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
