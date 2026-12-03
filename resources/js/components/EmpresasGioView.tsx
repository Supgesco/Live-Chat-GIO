import React, { useEffect, useState } from 'react';
import { chatApi } from '@/api/chatApi';
import type { GioCompany, GioStats, PreselectedCompanyPayload } from '@/types';

interface EmpresasGioViewProps {
  stats: GioStats | null;
  onStartChat: (payload: PreselectedCompanyPayload) => void;
}

export const EmpresasGioView: React.FC<EmpresasGioViewProps> = ({ stats, onStartChat }) => {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [companies, setCompanies] = useState<GioCompany[]>([]);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);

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
        const res = await chatApi.listGioCompanies(debounced, page, 24);
        if (!active) return;
        setCompanies(res.data);
        setTotal(res.total);
        setLastPage(res.last_page);
        setConnected(res.connected);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [debounced, page]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 animate-[surgir_0.35s_ease-out_both]">
      {/* KPIs reais do Banco de Dados GIO (padrão cartao-kpi do GioConvênios) */}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <div className="cartao-kpi" style={{ ['--cor' as string]: '#005a92' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Empresas no GIO
            </span>
            <i className="bi bi-buildings-fill text-[#005a92] dark:text-sky-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {(stats?.total_empresas ?? total).toLocaleString('pt-BR')}
          </p>
          <span className="text-[11px] text-slate-400">habilitadas para o chat</span>
        </div>

        <div className="cartao-kpi" style={{ ['--cor' as string]: '#d97706' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Projetos / Obras
            </span>
            <i className="bi bi-cone-striped text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {(stats?.total_projetos ?? 0).toLocaleString('pt-BR')}
          </p>
          <span className="text-[11px] text-slate-400">base db_sgo_homo</span>
        </div>

        <div className="cartao-kpi" style={{ ['--cor' as string]: '#198754' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Contratos Vinculados
            </span>
            <i className="bi bi-file-earmark-check-fill text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {(stats?.total_contratos ?? 0).toLocaleString('pt-BR')}
          </p>
          <span className="text-[11px] text-slate-400">SEIOP / SIAFE</span>
        </div>

        <div className="cartao-kpi" style={{ ['--cor' as string]: '#0ea5e9' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Municípios RJ
            </span>
            <i className="bi bi-geo-alt-fill text-sky-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {(stats?.total_municipios ?? 92).toLocaleString('pt-BR')}
          </p>
          <span className="text-[11px] text-slate-400">Estado do Rio de Janeiro</span>
        </div>
      </div>

      {/* Barra de busca e filtro */}
      <div className="cartao-gio p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Diretório de Empresas Cadastradas no GIO
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Todas as empresas registradas no banco do GIO podem iniciar atendimento online com a{' '}
              <strong>SUBFISCO</strong>.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por razão social ou CNPJ…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <i className="bi bi-x-circle-fill text-xs" />
              </button>
            )}
          </div>
        </div>

        {!connected && !loading ? (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <i className="bi bi-exclamation-triangle-fill mr-1.5" />
            Não foi possível conectar ao servidor PostgreSQL do GIO (`db_sgo_homo`) no momento.
            Verifique a conexão de rede SEIOP.
          </div>
        ) : loading ? (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70"
              />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma empresa encontrada para “{debounced}”.
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {companies.map((emp) => (
                <div
                  key={emp.id_empresa}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-[#005a92]/40 hover:shadow-md dark:border-gray-700 dark:bg-gray-800/70 dark:hover:border-sky-500/50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#005a92] dark:bg-sky-950 dark:text-sky-400">
                        <i className="bi bi-buildings-fill text-base" />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-gray-700 dark:text-slate-200">
                          {emp.total_obras} {emp.total_obras === 1 ? 'obra' : 'obras'}
                        </span>
                        {emp.atendimentos_count > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            {emp.atendimentos_count} no chat
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900 dark:text-white">
                      {emp.nome_empresa}
                    </h3>

                    <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      CNPJ: {emp.cnpj}
                    </p>

                    {emp.municipios.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {emp.municipios.map((mun) => (
                          <span
                            key={mun}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-gray-900 dark:text-slate-300"
                          >
                            <i className="bi bi-geo-alt text-[9px] text-orange-500" />
                            {mun}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-gray-700/80">
                    <span className="truncate font-mono text-[10px] text-slate-400">
                      {emp.ultimo_sei || emp.ultimo_contrato || `ID GIO #${emp.id_empresa}`}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onStartChat({
                          gio_empresa_id: emp.id_empresa,
                          company_name: emp.nome_empresa,
                          cnpj: emp.cnpj,
                          processo_sei: emp.ultimo_sei ?? emp.ultimo_contrato ?? undefined,
                          municipio: emp.municipios[0] ?? undefined,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#005a92] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#075f9a] cursor-pointer"
                    >
                      <i className="bi bi-chat-dots-fill" />
                      <span>Iniciar Chat</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Paginação */}
            <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 text-xs dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Mostrando página <strong>{page}</strong> de <strong>{lastPage}</strong> ({total}{' '}
                empresas encontradas)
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
          </>
        )}
      </div>
    </div>
  );
};
