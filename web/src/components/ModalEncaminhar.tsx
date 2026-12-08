import React, { useEffect, useState } from 'react';
import { extractApiError } from '@/api/chatApi';
import { SelectGio } from '@/components/SelectGio';
import type { Conversation, SectorKey } from '@/types';

interface ModalEncaminharProps {
  open: boolean;
  conversation: Conversation | null;
  initialSector?: SectorKey;
  initialReason?: string;
  onClose: () => void;
  onConfirm: (targetSector: SectorKey, reason: string) => Promise<void>;
}

const TARGET_OPTIONS: Array<{ value: SectorKey; label: string; helper: string }> = [
  {
    value: 'financas',
    label: 'Setor de Finanças (SUBFIN / GioFin)',
    helper: 'Pagamentos, liquidação de medições, empenho e SIAFE',
  },
  {
    value: 'projetos',
    label: 'Setor de Projetos e Prazos (SUBPROJ)',
    helper: 'Cronogramas, revisões de projeto executivo e aditivos de prazo',
  },
  {
    value: 'juridico',
    label: 'Assessoria Jurídica e Convênios (ASJUR)',
    helper: 'Minutas contratuais, reajustes, TAC e pareceres',
  },
  {
    value: 'protocolo',
    label: 'Protocolo e Cadastro Central (SEIOP)',
    helper: 'Certidões, credenciamento e tramitação SEI',
  },
  {
    value: 'subfisco',
    label: 'Retornar à SUBFISCO (Fiscalização)',
    helper: 'Reanálise técnica ou vistoria em campo',
  },
];

export const ModalEncaminhar: React.FC<ModalEncaminharProps> = ({
  open,
  conversation,
  initialSector = 'financas',
  initialReason = '',
  onClose,
  onConfirm,
}) => {
  const [targetSector, setTargetSector] = useState<SectorKey>(initialSector);
  const [reason, setReason] = useState(initialReason);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTargetSector(initialSector);
      setReason(initialReason);
      setSubmitError(null);
    }
  }, [open, initialSector, initialReason]);

  if (!open || !conversation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onConfirm(targetSector, reason.trim());
      onClose();
    } catch (err) {
      setSubmitError(extractApiError(err, 'Não foi possível encaminhar o atendimento.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4">
      <div className="my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900 animate-[surgir_0.25s_ease-out_both]">
        <div className="flex items-center justify-between rounded-t-2xl bg-gradient-to-r from-[#005a92] to-[#003d6b] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <i className="bi bi-arrow-left-right text-emerald-300" />
            <h3 className="text-sm font-bold">Encaminhar Atendimento</h3>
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
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-gray-800 dark:bg-gray-850">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Empresa Contratada
            </span>
            <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
              {conversation.title}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {conversation.protocol} · Origem:{' '}
              <strong>{conversation.current_sector.toUpperCase()}</strong>
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Setor de Destino Competente *
            </label>
            <SelectGio
              value={targetSector}
              onChange={(val) => setTargetSector(val as SectorKey)}
              options={TARGET_OPTIONS}
            />
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {TARGET_OPTIONS.find((o) => o.value === targetSector)?.helper}
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Despacho / Justificativa Auditada *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Fundamente tecnicamente o motivo do encaminhamento para o setor destino…"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
            />
            <p className="mt-1.5 flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400">
              <i className="bi bi-eye-slash shrink-0 text-[#005a92] dark:text-sky-400" />
              <span>Visível apenas para o setor responsável e administradores (oculto para a empresa).</span>
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-gray-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !reason.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <i
                className={`bi ${submitting ? 'bi-arrow-repeat animate-spin' : 'bi-check-circle-fill'}`}
              />
              <span>{submitting ? 'Encaminhando…' : 'Confirmar Encaminhamento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
