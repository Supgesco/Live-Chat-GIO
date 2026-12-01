import React, { useEffect, useState } from 'react';
import type { ClearConversationMode, Conversation } from '@/types';

interface ModalLimparConversaProps {
  open: boolean;
  scope: 'single' | 'all';
  conversation: Conversation | null;
  totalCount: number;
  onClose: () => void;
  onConfirmSingle: (mode: ClearConversationMode) => Promise<void>;
  onConfirmAll: () => Promise<void>;
}

export const ModalLimparConversa: React.FC<ModalLimparConversaProps> = ({
  open,
  scope,
  conversation,
  totalCount,
  onClose,
  onConfirmSingle,
  onConfirmAll,
}) => {
  const [mode, setMode] = useState<ClearConversationMode>('messages');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMode('messages');
    }
  }, [open, scope, conversation?.id]);

  if (!open) return null;
  if (scope === 'single' && !conversation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (scope === 'single') {
        await onConfirmSingle(mode);
      } else {
        await onConfirmAll();
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111827] animate-[surgir_0.25s_ease-out_both]">
        <div className="flex items-center justify-between bg-gradient-to-r from-red-700 to-red-600 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <i className="bi bi-trash3-fill text-red-100" />
            <h3 className="text-sm font-bold">
              {scope === 'single' ? 'Limpar Conversa' : 'Limpar Todos os Atendimentos'}
            </h3>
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
          {scope === 'single' && conversation ? (
            <>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Selecione como deseja limpar o atendimento da empresa{' '}
                <strong className="text-slate-900 dark:text-white">{conversation.title}</strong>
                {conversation.protocol ? (
                  <>
                    {' '}
                    (<span className="font-mono">{conversation.protocol}</span>)
                  </>
                ) : null}
                :
              </p>

              <div className="space-y-2">
                <label
                  className={[
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
                    mode === 'messages'
                      ? 'border-[#005a92] bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/40'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-[#1a2234]/70 dark:hover:bg-slate-800',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="clear_mode"
                    value="messages"
                    checked={mode === 'messages'}
                    onChange={() => setMode('messages')}
                    className="mt-0.5 accent-[#005a92]"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Limpar apenas as mensagens
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Apaga as mensagens e anexos desta conversa, mantendo o protocolo e os dados do
                      contrato abertos na lista.
                    </p>
                  </div>
                </label>

                <label
                  className={[
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
                    mode === 'delete'
                      ? 'border-red-500 bg-red-50/80 dark:border-red-500 dark:bg-red-950/35'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-[#1a2234]/70 dark:hover:bg-slate-800',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="clear_mode"
                    value="delete"
                    checked={mode === 'delete'}
                    onChange={() => setMode('delete')}
                    className="mt-0.5 accent-red-600"
                  />
                  <div>
                    <div className="text-xs font-bold text-red-700 dark:text-red-300">
                      Excluir conversa da lista
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Remove permanentemente este atendimento, suas mensagens e anexos da lista.
                    </p>
                  </div>
                </label>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-red-200/80 bg-red-50/80 p-3.5 text-xs leading-relaxed text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <i className="bi bi-exclamation-triangle-fill text-red-600 dark:text-red-400" />
                <span>Atenção: ação irreversível</span>
              </div>
              Todos os <strong>{totalCount}</strong> atendimento(s), mensagens e anexos do GIO
              Empresas serão removidos permanentemente da fila.
            </div>
          )}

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
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              <i className={`bi ${submitting ? 'bi-arrow-repeat animate-spin' : 'bi-trash3-fill'}`} />
              <span>
                {submitting
                  ? 'Limpando…'
                  : scope === 'single'
                    ? mode === 'delete'
                      ? 'Excluir Conversa'
                      : 'Limpar Mensagens'
                    : 'Limpar Todos'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
