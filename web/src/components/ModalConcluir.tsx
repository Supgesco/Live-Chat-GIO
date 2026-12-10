import React, { useEffect, useState } from 'react';
import { extractApiError } from '@/api/chatApi';
import { CONCLUSION_STATUS_LIST } from '@/constants/conclusionStatuses';
import type { ConclusionStatusKey, Conversation } from '@/types';

interface ModalConcluirProps {
  open: boolean;
  conversation: Conversation | null;
  onClose: () => void;
  onConfirm: (notes: string, conclusionStatus: ConclusionStatusKey) => Promise<void>;
}

export const ModalConcluir: React.FC<ModalConcluirProps> = ({
  open,
  conversation,
  onClose,
  onConfirm,
}) => {
  const [conclusionStatus, setConclusionStatus] =
    useState<ConclusionStatusKey>('concluido_sucesso');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setConclusionStatus('concluido_sucesso');
      setSubmitError(null);
    }
  }, [open]);

  if (!open || !conversation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onConfirm(notes.trim(), conclusionStatus);
      setNotes('');
      setConclusionStatus('concluido_sucesso');
      onClose();
    } catch (err) {
      setSubmitError(extractApiError(err, 'Não foi possível concluir o atendimento.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4">
      <div className="my-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111827] animate-[surgir_0.25s_ease-out_both]">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#005a92] to-[#084b7a] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <i className="bi bi-check2-circle text-emerald-300" />
            <h3 className="text-sm font-bold">Concluir Atendimento</h3>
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
          {submitError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <i className="bi bi-exclamation-octagon-fill shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Selecione o status de conclusão e registre o encerramento formal do atendimento da
            empresa{' '}
            <strong className="text-slate-900 dark:text-white">{conversation.title}</strong> (
            <span className="font-mono">{conversation.protocol}</span>).
          </p>

          <div>
            <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Fase / Status do Encerramento *
            </label>
            <div className="space-y-1.5" role="radiogroup" aria-label="Fase de conclusão do chat">
              {CONCLUSION_STATUS_LIST.map((opt) => {
                const selected = conclusionStatus === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setConclusionStatus(opt.key)}
                    className={[
                      'flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer',
                      selected
                        ? opt.cardActiveClass
                        : 'border-slate-200/90 bg-slate-50/70 hover:border-slate-300 hover:bg-white dark:border-slate-700/80 dark:bg-[#1a2234]/70 dark:hover:border-slate-600 dark:hover:bg-[#1a2234]',
                    ].join(' ')}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs ${opt.badgeClass}`}
                    >
                      <i className={`bi ${opt.icon}`} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {opt.label}
                        </span>
                        {selected && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${opt.badgeClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${opt.dotClass}`} />
                            Selecionado
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Despacho Final / Resumo da Resolução (Opcional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Orientações técnicas repassadas e medição encaminhada para liquidação no SIAFE."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-[#1a2234] dark:focus:text-slate-100"
            />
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#005a92] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#075f9a] disabled:opacity-50 cursor-pointer"
            >
              <i className={`bi ${submitting ? 'bi-arrow-repeat animate-spin' : 'bi-check-lg'}`} />
              <span>{submitting ? 'Concluindo…' : 'Confirmar Encerramento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
