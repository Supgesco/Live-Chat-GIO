import React, { useEffect, useState } from 'react';
import { extractApiError } from '@/api/chatApi';
import { SelectGio, type SelectOption } from '@/components/SelectGio';
import type { Conversation } from '@/types';
import { splitSeiAndContract } from '@/utils/contractRef';

interface ModalAgendarVistoriaProps {
  open: boolean;
  conversation: Conversation | null;
  onClose: () => void;
  onSubmitMessage: (formattedText: string) => Promise<void>;
}

const VISTORIA_OPTIONS: SelectOption[] = [
  {
    value: 'Vistoria Técnica de Medição',
    label: 'Vistoria Técnica de Medição',
    helper: 'Conferência em campo dos quantitativos do boletim de medição',
  },
  {
    value: 'Vistoria de Fiscalização de Canteiro',
    label: 'Vistoria de Fiscalização de Canteiro',
    helper: 'Acompanhamento de rotina, diário de obra e conformidade física',
  },
  {
    value: 'Vistoria de Recebimento Provisório',
    label: 'Vistoria de Recebimento Provisório',
    helper: 'Verificação para emissão do Termo de Recebimento Provisório (TRP)',
  },
  {
    value: 'Vistoria de Recebimento Definitivo',
    label: 'Vistoria de Recebimento Definitivo',
    helper: 'Vistoria final para emissão do Termo de Recebimento Definitivo (TRD)',
  },
  {
    value: 'Reunião de Alinhamento Técnico',
    label: 'Reunião de Alinhamento Técnico',
    helper: 'Alinhamento de cronograma, projeto executivo ou pendências contratuais',
  },
];

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function formatDateBr(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export const ModalAgendarVistoria: React.FC<ModalAgendarVistoriaProps> = ({
  open,
  conversation,
  onClose,
  onSubmitMessage,
}) => {
  const [tipo, setTipo] = useState(VISTORIA_OPTIONS[0].value);
  const [data, setData] = useState(getTomorrowIso);
  const [horario, setHorario] = useState('10:00');
  const [local, setLocal] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !conversation) return;
    setTipo(VISTORIA_OPTIONS[0].value);
    setData(getTomorrowIso());
    setHorario('10:00');
    setLocal(
      conversation.municipio
        ? `Canteiro de Obras — ${conversation.municipio}`
        : 'Canteiro de Obras da Contratada'
    );
    setObservacoes('Solicitamos a presença do engenheiro responsável e o Diário de Obra atualizado.');
    setSubmitError(null);
  }, [open, conversation]);

  if (!open || !conversation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !horario || !local.trim() || submitting) return;

    const lines = [
      `📅 AGENDAMENTO DE VISTORIA TÉCNICA — SEIOP`,
      `• Tipo: ${tipo}`,
      `• Data e Horário: ${formatDateBr(data)} às ${horario}`,
      `• Local: ${local.trim()}`,
    ];
    const { sei, contrato } = splitSeiAndContract(conversation.processo_sei);
    if (contrato) {
      lines.push(`• Número do Contrato: ${contrato}`);
    }
    if (sei) {
      lines.push(`• Processo SEI: ${sei}`);
    }
    if (observacoes.trim()) {
      lines.push(`• Orientações: ${observacoes.trim()}`);
    }
    lines.push('Por favor, confirme o recebimento e a disponibilidade da equipe técnica.');

    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmitMessage(lines.join('\n'));
      onClose();
    } catch (err) {
      setSubmitError(extractApiError(err, 'Não foi possível enviar o agendamento de vistoria.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4">
      <div className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900 animate-[surgir_0.25s_ease-out_both]">
        <div className="flex items-center justify-between rounded-t-2xl bg-gradient-to-r from-[#005a92] to-[#003d6b] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <i className="bi bi-calendar2-check-fill text-amber-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">Agendar Vistoria Técnica</h3>
              <p className="text-[10.5px] text-sky-200/90">
                Envia convocação estruturada diretamente no atendimento da empresa
              </p>
            </div>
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

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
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
              Empresa Convocada
            </span>
            <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
              {conversation.title}
            </p>
            {conversation.protocol && (
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {conversation.protocol}
                {conversation.processo_sei ? ` · ${conversation.processo_sei}` : ''}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Tipo de Vistoria / Reunião *
            </label>
            <SelectGio value={tipo} onChange={setTipo} options={VISTORIA_OPTIONS} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                Data *
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:focus:border-sky-500 dark:focus:bg-gray-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                Horário *
              </label>
              <input
                type="time"
                required
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:focus:border-sky-500 dark:focus:bg-gray-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Local / Ponto de Encontro *
            </label>
            <input
              type="text"
              required
              value={local}
              onChange={(e) => setLocal(e.target.value)}
              placeholder="Ex: Canteiro de Obras — Rua Principal, s/n"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
              Orientações / Documentos Necessários (Opcional)
            </label>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Trazer Diário de Obra, boletim de medição e EPIs…"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800"
            />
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
              disabled={submitting || !data || !horario || !local.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-orange-400 disabled:opacity-50 cursor-pointer"
            >
              <i
                className={`bi ${submitting ? 'bi-arrow-repeat animate-spin' : 'bi-calendar-check-fill'}`}
              />
              <span>{submitting ? 'Agendando…' : 'Enviar Agendamento no Chat'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
