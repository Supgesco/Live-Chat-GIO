import React, { useEffect, useState } from 'react';
import { chatApi } from '@/api/chatApi';
import type { GioAccessContext, GioProject, PreselectedCompanyPayload } from '@/types';

interface ObrasGioViewProps {
  access: GioAccessContext | null;
  onStartChat: (payload: PreselectedCompanyPayload) => void;
}

export const ObrasGioView: React.FC<ObrasGioViewProps> = ({ access, onStartChat }) => {
  const isEmpresa = access?.profile === 'empresa';
  const canOpenChat = access?.permissions.can_open_chat ?? false;

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [projects, setProjects] = useState<GioProject[]>([]);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await chatApi.listGioProjects(debounced, page, 20);
        if (!active) return;
        setProjects(res.data);
        setTotal(res.total);
        setLastPage(res.last_page);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [debounced, page, access?.profile, access?.empresa?.id_empresa]);

  const faseBadge = (fase?: string | null) => {
    const f = (fase ?? '').toUpperCase();
    if (f.includes('EXECU')) return 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300';
    if (f.includes('CONCLU')) {
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300';
    }
    if (f.includes('PARALIS') || f.includes('CANCEL')) {
      return 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300';
    }
    return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';
  };

  return (
    <div className="mx-auto w-full max-w-7xl animate-[surgir_0.35s_ease-out_both]">
      <div className="cartao-gio p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isEmpresa
                ? `Minhas Obras & Contratos · ${access?.empresa?.nome_empresa}`
                : 'Obras & Contratos Cadastrados no GIO'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEmpresa
                ? 'Somente obras e contratos vinculados ao CNPJ da sua empresa são exibidos aqui.'
                : 'Consulte obras da SEIOP em tempo real no banco do GIO e abra atendimento para a empresa contratada.'}
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEmpresa
                  ? 'Buscar por obra, município, contrato ou SEI…'
                  : 'Buscar obra, empresa, município, contrato ou SEI…'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100 sm:text-xs"
            />
          </div>
        </div>

        {/* Visualização em cards no mobile (< md) sem rolagem horizontal */}
        <div className="mt-4 space-y-3 md:hidden">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <i className="bi bi-arrow-repeat mr-2 animate-spin" />
              Consultando obras no banco do GIO…
            </div>
          ) : projects.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Nenhuma obra encontrada para o filtro informado.
            </div>
          ) : (
            projects.map((p) => (
              <div
                key={`mob-${p.id_obra}`}
                className="rounded-xl border border-slate-200/90 bg-white p-3.5 text-xs shadow-2xs dark:border-gray-700 dark:bg-gray-800/70"
              >
                <div className="flex items-start justify-between gap-2">
                  {!isEmpresa ? (
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug text-slate-900 dark:text-white">
                        {p.nome_empresa}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{p.cnpj}</p>
                    </div>
                  ) : (
                    <span className="font-mono text-[11px] font-bold text-[#005a92] dark:text-sky-400">
                      {p.numero_contrato || `Obra #${p.id_obra}`}
                    </span>
                  )}
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${faseBadge(
                      p.fase
                    )}`}
                  >
                    {p.fase || 'EM ACOMPANHAMENTO'}
                  </span>
                </div>

                <p className="mt-2 line-clamp-3 leading-relaxed text-slate-700 dark:text-slate-200">
                  {p.objeto || p.titulo}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    <i className="bi bi-geo-alt mr-1 text-orange-500" />
                    {p.municipio || '—'}
                  </span>
                  <span className="font-mono">
                    {p.numero_contrato || `Obra #${p.id_obra}`}
                    {p.processo_sei ? ` · ${p.processo_sei}` : ''}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-gray-700/80">
                  <a
                    href={p.portal_obra_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-gray-700 dark:text-slate-300 dark:hover:bg-gray-800"
                  >
                    <i className="bi bi-box-arrow-up-right" />
                    <span>Portal GIO</span>
                  </a>
                  {canOpenChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onStartChat({
                          gio_empresa_id: p.id_empresa,
                          obra_id: p.id_obra,
                          company_name: p.nome_empresa || access?.empresa?.nome_empresa || '',
                          cnpj: p.cnpj || access?.empresa?.cnpj,
                          processo_sei: p.processo_sei
                            ? `${p.processo_sei}${p.numero_contrato ? ` (${p.numero_contrato})` : ''}`
                            : p.numero_contrato ?? undefined,
                          municipio: p.municipio ?? undefined,
                        })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#005a92] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#075f9a] cursor-pointer"
                    >
                      <i className="bi bi-chat-dots-fill" />
                      <span>Chat SUBFISCO</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Tabela completa em tablet/desktop (md+) */}
        <div className="mt-5 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300">
                {!isEmpresa && <th className="px-3.5 py-3">Empresa Contratada</th>}
                <th className="px-3.5 py-3">Objeto / Obra</th>
                <th className="px-3.5 py-3">Município</th>
                <th className="px-3.5 py-3">Contrato / SEI</th>
                <th className="px-3.5 py-3">Fase</th>
                <th className="px-3.5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={isEmpresa ? 5 : 6} className="py-10 text-center text-slate-400">
                    <i className="bi bi-arrow-repeat mr-2 animate-spin" />
                    Consultando obras no banco do GIO…
                  </td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={isEmpresa ? 5 : 6} className="py-10 text-center text-slate-400">
                    Nenhuma obra encontrada para o filtro informado.
                  </td>
                </tr>
              ) : (
                projects.map((p) => (
                  <tr
                    key={p.id_obra}
                    className="transition hover:bg-sky-50/50 dark:hover:bg-gray-800/60"
                  >
                    {!isEmpresa && (
                      <td className="max-w-[210px] px-3.5 py-3 align-top">
                        <p className="font-bold text-slate-900 dark:text-white">{p.nome_empresa}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400">{p.cnpj}</p>
                      </td>
                    )}
                    <td className="max-w-[320px] px-3.5 py-3 align-top">
                      <p className="line-clamp-2 text-slate-700 dark:text-slate-200">
                        {p.objeto || p.titulo}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-top text-slate-600 dark:text-slate-300">
                      {p.municipio || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-top font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      <div>{p.numero_contrato || `Obra #${p.id_obra}`}</div>
                      {p.processo_sei && (
                        <div className="text-[10px] text-slate-400">{p.processo_sei}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-top">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${faseBadge(
                          p.fase
                        )}`}
                      >
                        {p.fase || 'EM ACOMPANHAMENTO'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right align-top">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={p.portal_obra_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir obra no Portal GIO"
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-gray-700 dark:text-slate-300 dark:hover:bg-gray-800"
                        >
                          <i className="bi bi-box-arrow-up-right" />
                        </a>
                        {canOpenChat && (
                          <button
                            type="button"
                            onClick={() =>
                              onStartChat({
                                gio_empresa_id: p.id_empresa,
                                obra_id: p.id_obra,
                                company_name: p.nome_empresa || access?.empresa?.nome_empresa || '',
                                cnpj: p.cnpj || access?.empresa?.cnpj,
                                processo_sei: p.processo_sei
                                  ? `${p.processo_sei}${p.numero_contrato ? ` (${p.numero_contrato})` : ''}`
                                  : p.numero_contrato ?? undefined,
                                municipio: p.municipio ?? undefined,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#005a92] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#075f9a] cursor-pointer"
                          >
                            <i className="bi bi-chat-dots-fill" />
                            <span>Chat SUBFISCO</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 text-xs dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-slate-500 dark:text-slate-400">
            Página <strong>{page}</strong> de <strong>{lastPage}</strong> (
            {total.toLocaleString('pt-BR')} {total === 1 ? 'obra' : 'obras'})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-gray-700 dark:text-slate-200 dark:hover:bg-gray-800 cursor-pointer"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-gray-700 dark:text-slate-200 dark:hover:bg-gray-800 cursor-pointer"
            >
              Próxima
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
