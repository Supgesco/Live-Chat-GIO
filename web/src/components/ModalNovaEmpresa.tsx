import React, { useEffect, useMemo, useRef, useState } from 'react';
import { chatApi, extractApiError } from '@/api/chatApi';
import { RichTextEditor } from '@/components/RichTextEditor';
import { SelectGio, type SelectOption } from '@/components/SelectGio';
import type {
  GioAccessContext,
  GioCompany,
  GioProject,
  PreselectedCompanyPayload,
} from '@/types';
import { combineSeiAndContract, splitSeiAndContract } from '@/utils/contractRef';
import { containsHtmlMarkup, extractPlainText } from '@/utils/safeHtml';

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const SUBJECT_OPTIONS: SelectOption[] = [
  { value: 'Dúvida sobre Medição / Pagamento', label: 'Dúvida sobre Medição / Pagamento' },
  { value: 'Agendamento de Vistoria de Canteiro', label: 'Agendamento de Vistoria de Canteiro' },
  { value: 'Revisão de Projeto Executivo / Prazos', label: 'Revisão de Projeto Executivo / Prazos' },
  { value: 'Termo Aditivo / Minuta Contratual', label: 'Termo Aditivo / Minuta Contratual' },
  { value: 'Protocolo Geral', label: 'Protocolo Geral' },
];

interface ModalNovaEmpresaProps {
  open: boolean;
  access: GioAccessContext | null;
  preselected: PreselectedCompanyPayload | null;
  onClose: () => void;
  onSubmit: (formData: FormData) => Promise<void>;
}

export const ModalNovaEmpresa: React.FC<ModalNovaEmpresaProps> = ({
  open,
  access,
  preselected,
  onClose,
  onSubmit,
}) => {
  const isEmpresaProfile = access?.profile === 'empresa' && Boolean(access.empresa);

  const [gioEmpresaId, setGioEmpresaId] = useState<number | null>(null);
  const [obraId, setObraId] = useState<number | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [numeroContrato, setNumeroContrato] = useState('');
  const [processoSei, setProcessoSei] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [subject, setSubject] = useState('Dúvida sobre Medição / Pagamento');
  const [message, setMessage] = useState('');
  const [formatMode, setFormatMode] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [companyError, setCompanyError] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  const messageInputRef = useRef<HTMLTextAreaElement>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const triggerShake = () => {
    setShaking(false);
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    window.requestAnimationFrame(() => {
      setShaking(true);
      shakeTimerRef.current = window.setTimeout(() => setShaking(false), 380);
    });
  };

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const [companySearch, setCompanySearch] = useState('');
  const [allGioCompanies, setAllGioCompanies] = useState<GioCompany[]>([]);
  const [totalGioCompanies, setTotalGioCompanies] = useState(0);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const companyFieldRef = useRef<HTMLDivElement>(null);

  const [companyProjects, setCompanyProjects] = useState<GioProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  // Fecha o dropdown ao clicar fora do campo de empresa
  useEffect(() => {
    if (!dropdownOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (companyFieldRef.current && !companyFieldRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [dropdownOpen]);

  // Inicializa campos respeitando o bloqueio de perfil Empresa
  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setMessageError(null);
    setCompanyError(null);
    setShaking(false);

    if (isEmpresaProfile && access?.empresa) {
      setGioEmpresaId(access.empresa.id_empresa);
      setCompanyName(access.empresa.nome_empresa);
      setCompanySearch(access.empresa.nome_empresa);
      setCnpj(access.empresa.cnpj);
      setObraId(preselected?.obra_id ?? null);
      const parsed = splitSeiAndContract(preselected?.processo_sei);
      setNumeroContrato(parsed.contrato ?? '');
      setProcessoSei(parsed.sei ?? '');
      setMunicipio(preselected?.municipio ?? '');
      if (preselected?.subject) setSubject(preselected.subject);
      setDropdownOpen(false);
      return;
    }

    if (preselected) {
      setGioEmpresaId(preselected.gio_empresa_id ?? null);
      setObraId(preselected.obra_id ?? null);
      setCompanyName(preselected.company_name);
      setCompanySearch(preselected.company_name);
      setCnpj(preselected.cnpj ?? '');
      const parsed = splitSeiAndContract(preselected.processo_sei);
      setNumeroContrato(parsed.contrato ?? '');
      setProcessoSei(parsed.sei ?? '');
      setMunicipio(preselected.municipio ?? '');
      if (preselected.subject) setSubject(preselected.subject);
      setDropdownOpen(false);
    } else {
      setGioEmpresaId(null);
      setObraId(null);
      setCompanyName('');
      setCompanySearch('');
      setCnpj('');
      setNumeroContrato('');
      setProcessoSei('');
      setMunicipio('');
      setCompanyProjects([]);
    }
  }, [open, preselected, isEmpresaProfile, access?.empresa]);

  // Carrega TODAS as empresas cadastradas no GIO ao abrir o modal (apenas SUBFISCO / Admin)
  useEffect(() => {
    if (!open || isEmpresaProfile) {
      setAllGioCompanies([]);
      setTotalGioCompanies(0);
      return;
    }
    let active = true;
    const loadAllCompanies = async () => {
      try {
        setLoadingCompanies(true);
        const res = await chatApi.listGioCompanies('', 1, 500);
        if (!active) return;
        setAllGioCompanies(res.data);
        setTotalGioCompanies(res.total);
      } catch {
        if (!active) return;
        setAllGioCompanies([]);
        setTotalGioCompanies(0);
      } finally {
        if (active) setLoadingCompanies(false);
      }
    };
    void loadAllCompanies();
    return () => {
      active = false;
    };
  }, [open, isEmpresaProfile]);

  // Filtro instantâneo sem acento sobre TODAS as empresas cadastradas no GIO (razão social, CNPJ ou município)
  const filteredCompanies = useMemo(() => {
    const q = normalizeSearch(companySearch);
    if (!q) return allGioCompanies;
    const qDigits = q.replace(/\D+/g, '');
    return allGioCompanies.filter((emp) => {
      if (normalizeSearch(emp.nome_empresa).includes(q)) return true;
      if (qDigits !== '' && (emp.cnpj_raw ?? emp.cnpj).replace(/\D+/g, '').includes(qDigits)) {
        return true;
      }
      if (emp.cnpj.toLowerCase().includes(q)) return true;
      return emp.municipios.some((m) => normalizeSearch(m).includes(q));
    });
  }, [allGioCompanies, companySearch]);

  // Carrega obras reais vinculadas à empresa selecionada (ou da própria empresa autenticada)
  useEffect(() => {
    if (!open || !gioEmpresaId) {
      setCompanyProjects([]);
      return;
    }
    let active = true;
    const loadProjects = async () => {
      try {
        setLoadingProjects(true);
        const projects = await chatApi.getCompanyProjects(gioEmpresaId);
        if (active) setCompanyProjects(projects);
      } catch {
        if (active) setCompanyProjects([]);
      } finally {
        if (active) setLoadingProjects(false);
      }
    };
    void loadProjects();
    return () => {
      active = false;
    };
  }, [gioEmpresaId, open]);

  if (!open) return null;

  const selectGioCompany = (emp: GioCompany) => {
    setGioEmpresaId(emp.id_empresa);
    setObraId(null);
    setCompanyName(emp.nome_empresa);
    setCompanySearch(emp.nome_empresa);
    setCnpj(emp.cnpj);
    setNumeroContrato(emp.ultimo_contrato ?? '');
    setProcessoSei(emp.ultimo_sei ?? '');
    setMunicipio(emp.municipios[0] ?? '');
    setCompanyError(null);
    setDropdownOpen(false);
  };

  const handleSelectProject = (idStr: string) => {
    if (!idStr) {
      setObraId(null);
      return;
    }
    const id = Number(idStr);
    const proj = companyProjects.find((p) => p.id_obra === id);
    if (!proj) return;
    setObraId(proj.id_obra);
    setNumeroContrato(proj.numero_contrato ?? '');
    setProcessoSei(proj.processo_sei ?? '');
    if (proj.municipio) setMunicipio(proj.municipio);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const finalName = isEmpresaProfile
      ? (access?.empresa?.nome_empresa ?? companyName)
      : (companyName || companySearch).trim();

    let hasError = false;
    if (!finalName) {
      setCompanyError('Campo obrigatório: informe ou selecione uma empresa.');
      hasError = true;
    } else {
      setCompanyError(null);
    }

    if (!message.trim()) {
      setMessageError('Campo obrigatório: preencha a mensagem inicial para enviar.');
      hasError = true;
    } else {
      setMessageError(null);
    }

    if (hasError) {
      triggerShake();
      if (!message.trim()) {
        messageInputRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const fd = new FormData();
      if (gioEmpresaId) fd.append('gio_empresa_id', String(gioEmpresaId));
      if (obraId) fd.append('obra_id', String(obraId));
      fd.append('company_name', finalName);
      if (cnpj.trim()) fd.append('cnpj', cnpj.trim());
      const combinedRef = combineSeiAndContract(processoSei, numeroContrato);
      if (combinedRef) fd.append('processo_sei', combinedRef);
      if (municipio.trim()) fd.append('municipio', municipio.trim());
      if (isEmpresaProfile && contactPerson.trim()) {
        fd.append('contact_person', contactPerson.trim());
      }
      fd.append('subject', subject);
      fd.append('message', message.trim());
      if (file) fd.append('attachment', file);

      await onSubmit(fd);
      setMessage('');
      setFormatMode(false);
      setContactPerson('');
      setFile(null);
      setSubmitError(null);
      setMessageError(null);
      setCompanyError(null);
      onClose();
    } catch (err) {
      setSubmitError(extractApiError(err, 'Não foi possível iniciar o atendimento.'));
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4">
      <div
        className={`my-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900 ${
          shaking ? 'animate-tremidinha' : 'animate-[surgir_0.25s_ease-out_both]'
        }`}
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#005a92] to-[#003d6b] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <i className="bi bi-buildings-fill text-sky-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">
                {isEmpresaProfile
                  ? 'GIO Empresas · Iniciar Atendimento com a SUBFISCO'
                  : 'GIO Empresas · Entrar em contato com empresa'}
              </h3>
              <p className="text-[10.5px] text-sky-200/90">
                {isEmpresaProfile
                  ? 'Canal autenticado diretamente pela sua sessão do GIO'
                  : 'Integrado ao cadastro oficial de empresas do banco do GIO'}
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

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5 p-5">
          {submitError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <i className="bi bi-exclamation-octagon-fill shrink-0" />
              <span>{submitError}</span>
            </div>
          )}
          {/* Empresa travada automaticamente quando perfil = empresa; pesquisável para SUBFISCO/Admin */}
          {isEmpresaProfile && access?.empresa ? (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  <i className="bi bi-lock-fill mr-1" />
                  Empresa Autenticada pelo GIO
                </span>
                <span className="font-mono text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-200">
                  CNPJ: {access.empresa.cnpj}
                </span>
              </div>
              <p className="mt-1 text-xs font-extrabold text-slate-900 dark:text-white">
                {access.empresa.nome_empresa}
              </p>
            </div>
          ) : (
            <div className="relative" ref={companyFieldRef}>
              <label className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                <span>Empresa Cadastrada no GIO (Razão Social ou CNPJ) *</span>
                {loadingCompanies ? (
                  <span className="text-[10px] font-medium text-[#005a92] dark:text-sky-400">
                    <i className="bi bi-arrow-repeat mr-1 animate-spin" />
                    Consultando GIO…
                  </span>
                ) : totalGioCompanies > 0 ? (
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                    {totalGioCompanies} disponíveis
                  </span>
                ) : null}
              </label>
              <input
                type="text"
                value={companySearch}
                aria-invalid={Boolean(companyError)}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setCompanySearch(e.target.value);
                  setCompanyName(e.target.value);
                  setGioEmpresaId(null);
                  if (companyError) setCompanyError(null);
                  setDropdownOpen(true);
                }}
                placeholder="Clique ou digite o nome / CNPJ da empresa no GIO…"
                className={[
                  'w-full rounded-xl border bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:bg-gray-800 dark:focus:text-slate-100',
                  companyError
                    ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500'
                    : 'border-slate-200 focus:border-[#005a92] focus:ring-[#005a92]/20 dark:border-gray-700 dark:focus:border-sky-500',
                ].join(' ')}
              />
              {companyError && (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400"
                >
                  <i className="bi bi-exclamation-circle-fill shrink-0 text-xs" />
                  <span>{companyError}</span>
                </p>
              )}

              {dropdownOpen && !loadingCompanies && allGioCompanies.length > 0 && (
                <div className="absolute left-0 right-0 z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-2xl ring-1 ring-black/10">
                  <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 backdrop-blur-xs">
                    Empresas cadastradas no GIO ({filteredCompanies.length} de {allGioCompanies.length})
                  </div>
                  {filteredCompanies.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-slate-500">
                      Nenhuma empresa encontrada para “{companySearch}”.
                    </div>
                  ) : (
                    filteredCompanies.map((emp) => (
                      <button
                        key={emp.id_empresa}
                        type="button"
                        onClick={() => selectGioCompany(emp)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-sky-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">
                            {emp.nome_empresa}
                          </p>
                          <p className="font-mono text-[10px] text-slate-600">
                            CNPJ: {emp.cnpj}
                            {emp.municipios.length > 0 ? ` · ${emp.municipios[0]}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92]">
                          {emp.total_obras} {emp.total_obras === 1 ? 'obra' : 'obras'}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Seletor de obras/contratos da própria empresa */}
          {gioEmpresaId && (
            <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3 dark:border-sky-900/60 dark:bg-sky-950/30">
              <label className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#005a92] dark:text-sky-300">
                <span>
                  <i className="bi bi-cone-striped mr-1" />
                  Vincular Obra / Contrato ({companyProjects.length} disponíveis)
                </span>
                {loadingProjects && <i className="bi bi-arrow-repeat animate-spin" />}
              </label>
              <SelectGio
                value={obraId ? String(obraId) : ''}
                onChange={handleSelectProject}
                placeholder="— Selecione uma obra/contrato (opcional) —"
                options={[
                  { value: '', label: '— Nenhuma obra específica (atendimento geral) —' },
                  ...companyProjects.map((p) => ({
                    value: String(p.id_obra),
                    label: `[${p.numero_contrato || `Obra #${p.id_obra}`}] ${
                      p.municipio ? `${p.municipio} — ` : ''
                    }${p.titulo}`,
                    helper: p.processo_sei ? `Processo SEI: ${p.processo_sei}` : undefined,
                  })),
                ]}
              />
            </div>
          )}

          {!isEmpresaProfile && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                CNPJ
              </label>
              <input
                type="text"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Número do Contrato
              </label>
              <input
                type="text"
                value={numeroContrato}
                onChange={(e) => setNumeroContrato(e.target.value)}
                placeholder="Ex: 012/2025"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Processo SEI
              </label>
              <input
                type="text"
                value={processoSei}
                onChange={(e) => setProcessoSei(e.target.value)}
                placeholder="Ex: SEI-330001/001275/2024"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {isEmpresaProfile && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Engenheiro / Representante
                </label>
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Ex: Eng. Residente"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
                />
              </div>
            )}

            <div className={!isEmpresaProfile ? 'sm:col-span-2' : ''}>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assunto Inicial
              </label>
              <SelectGio value={subject} onChange={setSubject} options={SUBJECT_OPTIONS} />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isEmpresaProfile
                  ? 'Mensagem Inicial para a SUBFISCO *'
                  : 'Mensagem Inicial do Atendente (SUBFISCO) *'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setFormatMode((prev) => {
                    const next = !prev;
                    if (!next && containsHtmlMarkup(message)) {
                      setMessage(extractPlainText(message));
                    }
                    return next;
                  });
                }}
                className={[
                  'inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-bold transition cursor-pointer',
                  formatMode
                    ? 'border-[#005a92] bg-[#005a92] text-white dark:border-sky-500 dark:bg-sky-600'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300 dark:hover:bg-gray-700',
                ].join(' ')}
              >
                <i className="bi bi-type text-xs" />
                <span>Formatar</span>
              </button>
            </div>

            {formatMode ? (
              <RichTextEditor
                minHeightClass="min-h-[92px]"
                value={message}
                hasError={Boolean(messageError)}
                onChange={(next) => {
                  setMessage(next);
                  if (messageError) setMessageError(null);
                }}
                placeholder={
                  isEmpresaProfile
                    ? 'Descreva a solicitação da empresa para a equipe da SUBFISCO…'
                    : 'Escreva a mensagem inicial da equipe SUBFISCO para a empresa…'
                }
              />
            ) : (
              <textarea
                ref={messageInputRef}
                rows={3}
                value={message}
                aria-invalid={Boolean(messageError)}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (messageError) setMessageError(null);
                }}
                placeholder={
                  isEmpresaProfile
                    ? 'Descreva a solicitação da empresa para a equipe da SUBFISCO…'
                    : 'Escreva a mensagem inicial da equipe SUBFISCO para a empresa…'
                }
                className={[
                  'w-full resize-none rounded-xl border bg-slate-50 p-2.5 text-xs text-slate-900 placeholder-slate-400 transition focus:bg-white focus:outline-none dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:bg-gray-800 dark:focus:text-slate-100',
                  messageError
                    ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500 dark:border-red-500 dark:focus:border-red-400'
                    : 'border-slate-200 focus:border-[#005a92] dark:border-gray-700 dark:focus:border-sky-500',
                ].join(' ')}
              />
            )}
            {messageError && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400"
              >
                <i className="bi bi-exclamation-circle-fill shrink-0 text-xs" />
                <span>{messageError}</span>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Anexar Documento / Folha de Medição (Opcional)
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-slate-500 file:mr-2.5 file:rounded-xl file:border-0 file:bg-[#005a92] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#075f9a] dark:text-slate-400"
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
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-orange-600 disabled:opacity-50 cursor-pointer"
            >
              <i className={`bi ${submitting ? 'bi-arrow-repeat animate-spin' : 'bi-send-fill'}`} />
              <span>
                {submitting
                  ? 'Enviando…'
                  : isEmpresaProfile
                    ? 'Iniciar Atendimento SUBFISCO'
                    : 'Entrar em contato com empresa'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
