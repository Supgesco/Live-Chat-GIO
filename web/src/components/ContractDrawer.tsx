import React, { useEffect } from 'react';
import { getConclusionStatusStyle } from '@/constants/conclusionStatuses';
import { getSectorStyle } from '@/constants/sectors';
import type { Conversation, GioAccessContext } from '@/types';
import { splitSeiAndContract } from '@/utils/contractRef';

interface ContractDrawerProps {
  access?: GioAccessContext | null;
  gioPortalUrl?: string | null;
  conversation: Conversation;
  open: boolean;
  onClose: () => void;
}

export const ContractDrawer: React.FC<ContractDrawerProps> = ({
  access,
  gioPortalUrl,
  conversation,
  open,
  onClose,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const isClosed = conversation.status === 'concluido';
  const conclusionStyle = isClosed
    ? getConclusionStatusStyle(conversation.conclusion_status)
    : null;
  const cleanPortalBase = (gioPortalUrl ?? '').replace(/\/+$/, '');
  const fallbackPortalUrl = cleanPortalBase ? `${cleanPortalBase}/visao-executiva` : null;
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1280) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end xl:static xl:inset-auto xl:z-auto xl:flex xl:h-full">
      <button
        type="button"
        aria-label="Fechar ficha do contrato"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px] xl:hidden"
      />
      <aside className="relative z-10 flex h-full w-[88vw] max-w-sm shrink-0 flex-col overflow-y-auto border-l border-slate-200/80 bg-white p-4 shadow-2xl dark:border-gray-800 dark:bg-gray-900 xl:w-80 xl:max-w-none xl:bg-slate-50/50 xl:shadow-none xl:dark:bg-gray-900/70">
      <div className="mb-4 flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-gray-800">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          <i className="bi bi-shield-check text-[#005a92] dark:text-sky-400" />
          Ficha do Contrato GIO
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-gray-800 dark:hover:text-slate-200 cursor-pointer"
        >
          <i className="bi bi-x-lg text-xs" />
        </button>
      </div>

      {/* Card Empresa / Contrato vinculado ao GIO */}
      <div className="mb-5 space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-xs shadow-2xs dark:border-gray-800 dark:bg-gray-800/80">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#005a92] dark:text-sky-400">
            Empresa Contratada
          </span>
          <p className="mt-0.5 font-bold text-slate-900 dark:text-white">{conversation.title}</p>
        </div>

        {conversation.cnpj && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-700">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">CNPJ</span>
            <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {conversation.cnpj}
            </span>
          </div>
        )}

        {conversation.municipio && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-700">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Município</span>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {conversation.municipio}
            </span>
          </div>
        )}

        {conversation.protocol && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-700">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Protocolo</span>
            <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
              {conversation.protocol}
            </span>
          </div>
        )}

        {(() => {
          const { sei, contrato } = splitSeiAndContract(conversation.processo_sei);
          return (
            <>
              {contrato && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-700">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Número do Contrato
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {contrato}
                  </span>
                </div>
              )}
              {sei && (
                <div className="border-t border-slate-100 pt-2 dark:border-gray-700">
                  <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                    Processo SEI
                  </span>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {sei}
                  </p>
                </div>
              )}
            </>
          );
        })()}

        {isClosed && conclusionStyle && (
          <div className="border-t border-slate-100 pt-2 dark:border-gray-700">
            <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              Fase de Conclusão
            </span>
            <div className="mt-1">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${conclusionStyle.badgeClass}`}
              >
                <i className={`bi ${conclusionStyle.icon}`} />
                <span>{conclusionStyle.label}</span>
              </span>
            </div>
          </div>
        )}

        {!isEmpresa && (conversation.portal_obra_url || fallbackPortalUrl) && (
          <div className="border-t border-slate-100 pt-2.5 dark:border-gray-700">
            <a
              href={conversation.portal_obra_url || fallbackPortalUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#005a92] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[#075f9a]"
            >
              <i className="bi bi-box-arrow-up-right" />
              <span>
                {conversation.portal_obra_url && conversation.obra_id
                  ? `Abrir Obra #${conversation.obra_id} no Portal GIO`
                  : 'Acessar Portal GIO'}
              </span>
            </a>
          </div>
        )}
      </div>

      {/* Trilha de Encaminhamentos SEIOP */}
      <div>
        <span className="mb-2.5 block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Trilha de Encaminhamentos
        </span>

        <div className="space-y-2.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-white p-3 text-xs dark:border-gray-800 dark:bg-gray-800/70">
            <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[10px] font-extrabold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              1
            </div>
            <div className="min-w-0">
              <span className="block font-bold text-slate-800 dark:text-slate-100">
                Entrada: SUBFISCO
              </span>
              <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
                Primeiro contato e triagem técnica
              </span>
              {conversation.created_at_formatted && (
                <span className="mt-1 block font-mono text-[9.5px] text-slate-400">
                  {conversation.created_at_formatted}
                </span>
              )}
            </div>
          </div>

          {conversation.forwarding_history.map((item, idx) => {
            const dest = getSectorStyle(item.to_sector);
            return (
              <div
                key={item.id ?? idx}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-white p-3 text-xs dark:border-gray-800 dark:bg-gray-800/70"
              >
                <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  {idx + 2}
                </div>
                <div className="min-w-0">
                  <span className="block truncate font-bold text-slate-800 dark:text-slate-100">
                    {dest.nome}
                  </span>
                  {item.reason && (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      “{item.reason}”
                    </p>
                  )}
                  <span className="mt-1.5 block font-mono text-[9.5px] text-slate-400 dark:text-slate-500">
                    {item.date_time} · {item.attendant_name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
    </div>
  );
};
