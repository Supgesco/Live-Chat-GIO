import axios from 'axios';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  captureRedirectToken,
  chatApi,
  loadSimulationState,
  saveSimulationState,
} from '@/api/chatApi';
import { ChatCanvas } from '@/components/ChatCanvas';
import { ContractDrawer } from '@/components/ContractDrawer';
import { ConversationList } from '@/components/ConversationList';
import { EmpresasGioView } from '@/components/EmpresasGioView';
import { ModalAgendarVistoria } from '@/components/ModalAgendarVistoria';
import { ModalConcluir } from '@/components/ModalConcluir';
import { ModalEncaminhar } from '@/components/ModalEncaminhar';
import { ModalNovaEmpresa } from '@/components/ModalNovaEmpresa';
import { ObrasGioView } from '@/components/ObrasGioView';
import { PrintMemoSeiop } from '@/components/PrintMemoSeiop';
import { SidebarGio } from '@/components/SidebarGio';
import { TopBarGio } from '@/components/TopBarGio';
import type {
  ActiveView,
  ChatMessage,
  ConclusionStatusFilter,
  ConclusionStatusKey,
  Conversation,
  ConversationStatusFilter,
  EcosystemApp,
  FilterSectorKey,
  GioAccessContext,
  GioSummary,
  PreselectedCompanyPayload,
  SectorCounts,
  SectorKey,
  SimulationState,
} from '@/types';

const EMPTY_COUNTS: SectorCounts = {
  todos: 0,
  subfisco: 0,
  financas: 0,
  projetos: 0,
  juridico: 0,
  protocolo: 0,
  concluidos: 0,
  aguardando: 0,
  nao_lidas: 0,
  lixeira: 0,
};

export default function App() {
  // Captura token Sanctum vindo do redirecionamento do site base do GIO (?token=...) antes da 1ª requisição
  const [tokenReady] = useState<boolean>(() => {
    captureRedirectToken();
    return true;
  });

  const [darkMode, setDarkMode] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark')
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );

  const [simulation, setSimulation] = useState<SimulationState>(() => loadSimulationState());
  const [access, setAccess] = useState<GioAccessContext | null>(null);
  const [authBlocked, setAuthBlocked] = useState<{ message: string; loginUrl: string } | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [activeSector, setActiveSector] = useState<FilterSectorKey>('todos');
  const [listFilter, setListFilter] = useState<ConversationStatusFilter>('ativos');
  const [conclusionFilter, setConclusionFilter] = useState<ConclusionStatusFilter>('todos');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [counts, setCounts] = useState<SectorCounts>(EMPTY_COUNTS);
  const [gioSummary, setGioSummary] = useState<GioSummary | null>(null);
  const [ecosystemApps, setEcosystemApps] = useState<EcosystemApp[]>([]);

  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  // Modais
  const [modalNewCompanyOpen, setModalNewCompanyOpen] = useState(false);
  const [preselectedCompany, setPreselectedCompany] = useState<PreselectedCompanyPayload | null>(
    null
  );
  const [modalForwardState, setModalForwardState] = useState<{
    open: boolean;
    sector: SectorKey;
    reason: string;
  }>({ open: false, sector: 'financas', reason: '' });
  const [modalCloseOpen, setModalCloseOpen] = useState(false);
  const [modalVistoriaOpen, setModalVistoriaOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingConversationIdRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadConversationDetail = useCallback(async (id: number, silent = false, markRead = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const data = await chatApi.getConversation(id, markRead);
      setActiveConversation(data.conversation);
      setMessages(data.messages);
      if (markRead && data.counts) {
        setCounts(data.counts);
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
        );
      }
    } catch {
      setActiveConversation(null);
      setMessages([]);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  // Troca de perfil simulado (somente em ambiente local/homologação)
  const handleChangeSimulation = (next: SimulationState) => {
    saveSimulationState(next);
    setSimulation(next);
    setActiveConversation(null);
    setMessages([]);
    setMobileChatOpen(false);
    setListFilter('ativos');
    setConclusionFilter('todos');
    setSearch('');
    setDebouncedSearch('');
    setActiveSector(
      next.profile === 'financas' ||
        next.profile === 'projetos' ||
        next.profile === 'juridico' ||
        next.profile === 'protocolo'
        ? next.profile
        : 'todos'
    );
    if (next.profile === 'empresa') {
      setActiveView('chat');
    } else if (
      next.profile === 'financas' ||
      next.profile === 'projetos' ||
      next.profile === 'juridico' ||
      next.profile === 'protocolo'
    ) {
      setActiveView((v) => (v === 'empresas' ? 'chat' : v));
    }
  };

  const isConcludedView = activeView === 'concluidos';
  const statusFilter: ConversationStatusFilter = isConcludedView ? 'concluidos' : listFilter;
  const isTrashView = statusFilter === 'lixeira';
  const querySector: FilterSectorKey =
    isConcludedView || statusFilter === 'concluidos' || isTrashView ? 'todos' : activeSector;
  const activeConclusionFilter: ConclusionStatusFilter =
    statusFilter === 'concluidos' ? conclusionFilter : 'todos';

  // Bootstrap + recarga sempre que perfil, aba (ativos/concluídos), setor ou busca mudam
  useEffect(() => {
    if (!tokenReady) return;
    let active = true;
    const fetchAll = async () => {
      setLoadingList(true);
      try {
        const data = await chatApi.bootstrap(
          querySector,
          debouncedSearch,
          statusFilter,
          activeConclusionFilter
        );
        if (!active) return;

        setAuthBlocked(null);
        setAccess(data.access);
        setConversations(data.conversations);
        setCounts(data.counts);
        setGioSummary(data.gio);
        setEcosystemApps(data.ecosystem_apps ?? []);

        // Garante que cada perfil só permaneça em abas liberadas pelo filtro do GIO
        if (!data.access.permissions.can_view_companies_directory) {
          setActiveView((prev) => (prev === 'empresas' ? 'chat' : prev));
        }
        if (!data.access.permissions.can_view_all_projects) {
          setActiveView((prev) => (prev === 'obras' ? 'chat' : prev));
        }

        setActiveConversation((prev) => {
          const pendingId = pendingConversationIdRef.current;
          const pendingMatch = pendingId
            ? data.conversations.find((c) => c.id === pendingId)
            : undefined;
          if (pendingMatch) {
            pendingConversationIdRef.current = null;
            void loadConversationDetail(pendingMatch.id, false, true);
            return pendingMatch;
          }
          const stillExists = prev && data.conversations.some((c) => c.id === prev.id);
          const nextConv = stillExists ? prev : (data.conversations[0] ?? null);
          if (nextConv) {
            void loadConversationDetail(nextConv.id, Boolean(stillExists), false);
          } else {
            setMessages([]);
          }
          return nextConv;
        });
      } catch (err) {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setAuthBlocked({
            message:
              err.response.data?.message ||
              'Sessão do GIO necessária. Acesse o GIO Empresas através do site base do GIO.',
            loginUrl: err.response.data?.login_url || 'https://subtsi.obras.rj.gov.br/login',
          });
        }
      } finally {
        if (active) setLoadingList(false);
      }
    };

    void fetchAll();
    return () => {
      active = false;
    };
  }, [
    tokenReady,
    simulation,
    querySector,
    statusFilter,
    activeConclusionFilter,
    debouncedSearch,
    loadConversationDetail,
  ]);

  // Polling leve (4.5s) para novas mensagens e status
  useEffect(() => {
    if ((activeView !== 'chat' && activeView !== 'concluidos') || authBlocked) return;
    const interval = window.setInterval(async () => {
      try {
        const listData = await chatApi.listConversations(
          querySector,
          debouncedSearch,
          statusFilter,
          activeConclusionFilter
        );
        setConversations(listData.conversations);
        setCounts(listData.counts);
        if (activeConversation && listData.conversations.some((c) => c.id === activeConversation.id)) {
          const detail = await chatApi.getConversation(activeConversation.id, false);
          setActiveConversation(detail.conversation);
          setMessages(detail.messages);
        }
      } catch {
        // Ignora falhas transitórias
      }
    }, 4500);

    return () => window.clearInterval(interval);
  }, [
    activeView,
    querySector,
    statusFilter,
    activeConclusionFilter,
    debouncedSearch,
    activeConversation?.id,
    authBlocked,
  ]);

  const handleOpenNewCompanyModal = (preset: PreselectedCompanyPayload | null = null) => {
    if (!access?.permissions.can_open_chat) return;
    setPreselectedCompany(preset);
    setModalNewCompanyOpen(true);
  };

  const handleSelectConversation = (conv: Conversation) => {
    setActiveConversation(conv);
    setMobileChatOpen(true);
    void loadConversationDetail(conv.id, false, !conv.is_trashed);
  };

  const handleOpenConversationById = async (conversationId: number) => {
    pendingConversationIdRef.current = conversationId;
    setSearch('');
    setDebouncedSearch('');
    setListFilter('ativos');
    if (access?.permissions.can_view_all_conversations) {
      setActiveSector('todos');
    }
    setActiveView('chat');
    setMobileChatOpen(true);
    await loadConversationDetail(conversationId, false, true);
  };

  const handleStatusFilterChange = (nextFilter: ConversationStatusFilter) => {
    setMobileChatOpen(false);
    if (isConcludedView && nextFilter !== 'concluidos') {
      setActiveView('chat');
    }
    if (nextFilter !== 'concluidos') {
      setConclusionFilter('todos');
    }
    setListFilter(nextFilter);
  };

  const handleCompanyIntake = async (formData: FormData) => {
    const result = await chatApi.companyIntake(formData);
    setCounts(result.counts);
    setActiveSector('todos');
    setListFilter('ativos');
    setConclusionFilter('todos');
    setSearch('');
    setActiveView('chat');
    const listData = await chatApi.listConversations('todos', '', 'ativos');
    setConversations(listData.conversations);
    setActiveConversation(result.conversation);
    setMessages(result.messages);
    setMobileChatOpen(true);
    showToast(`Protocolo ${result.conversation.protocol} recebido pela SUBFISCO.`);
  };

  const handleSendMessage = async (text: string, asCompany: boolean, file: File | null) => {
    if (!activeConversation) return;
    setSending(true);
    try {
      const fd = new FormData();
      if (text) fd.append('content', text);
      fd.append('as_company', asCompany ? '1' : '0');
      if (file) fd.append('attachment', file);

      const res = await chatApi.sendMessage(activeConversation.id, fd);
      setMessages((prev) => [...prev, res.message]);
      setActiveConversation(res.conversation);

      const listData = await chatApi.listConversations(activeSector, debouncedSearch);
      setConversations(listData.conversations);
      setCounts(listData.counts);
    } finally {
      setSending(false);
    }
  };

  const handleForwardSector = async (targetSector: SectorKey, reason: string) => {
    if (!activeConversation) return;
    const res = await chatApi.forwardSector(activeConversation.id, targetSector, reason);
    setActiveConversation(res.conversation);
    setMessages((prev) => [...prev, res.audit_message]);
    setCounts(res.counts);

    const listData = await chatApi.listConversations(activeSector, debouncedSearch);
    setConversations(listData.conversations);
    showToast(`Atendimento encaminhado para ${targetSector.toUpperCase()} com auditoria SEIOP.`);
  };

  const handleCloseTicket = async (notes: string, conclusionStatus: ConclusionStatusKey) => {
    if (!activeConversation) return;
    const res = await chatApi.closeTicket(activeConversation.id, notes, conclusionStatus);
    setCounts(res.counts);

    const listData = await chatApi.listConversations(
      querySector,
      debouncedSearch,
      statusFilter,
      activeConclusionFilter
    );
    setConversations(listData.conversations);
    const nextConv = listData.conversations[0] ?? null;
    setActiveConversation(nextConv);
    if (nextConv) {
      void loadConversationDetail(nextConv.id);
    } else {
      setMessages([]);
    }
    const statusLabel = res.conversation.conclusion_status_label || 'Concluído';
    showToast(`Atendimento ${res.conversation.protocol} encerrado (${statusLabel}).`);
  };

  const handleStartEditMessage = async (messageId: number): Promise<number> => {
    if (!activeConversation) return 0;
    const res = await chatApi.startEditMessage(activeConversation.id, messageId);
    return res.remaining_seconds;
  };

  const handleCancelEditMessage = async (messageId: number): Promise<number> => {
    if (!activeConversation) return 0;
    const res = await chatApi.cancelEditMessage(activeConversation.id, messageId);
    return res.remaining_seconds;
  };

  const handleUpdateMessage = async (
    messageId: number,
    newContent: string
  ): Promise<number | undefined> => {
    if (!activeConversation) return undefined;
    const res = await chatApi.updateMessage(activeConversation.id, messageId, newContent);
    setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
    setActiveConversation(res.conversation);
    setCounts(res.counts);

    const listData = await chatApi.listConversations(querySector, debouncedSearch, statusFilter);
    setConversations(listData.conversations);
    showToast('Mensagem editada com sucesso.');
    return res.message.edit_remaining_seconds;
  };

  const handleDeleteMessage = async (messageId: number) => {
    if (!activeConversation) return;
    const res = await chatApi.deleteMessage(activeConversation.id, messageId);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    setActiveConversation(res.conversation);
    setCounts(res.counts);

    const listData = await chatApi.listConversations(querySector, debouncedSearch, statusFilter);
    setConversations(listData.conversations);
    showToast('Mensagem excluída.');
  };

  const handleTrashConversation = async (conversationId: number) => {
    const res = await chatApi.trashConversation(conversationId);
    setCounts(res.counts);
    const listData = await chatApi.listConversations(querySector, debouncedSearch, statusFilter);
    setConversations(listData.conversations);
    const nextConv = listData.conversations[0] ?? null;
    setActiveConversation(nextConv);
    if (nextConv) {
      void loadConversationDetail(nextConv.id, false, false);
    } else {
      setMessages([]);
      setMobileChatOpen(false);
    }
    showToast('Conversa movida para a Lixeira.');
  };

  const handleRestoreConversation = async (conversationId: number) => {
    const res = await chatApi.restoreConversation(conversationId);
    setCounts(res.counts);
    const listData = await chatApi.listConversations(querySector, debouncedSearch, statusFilter);
    setConversations(listData.conversations);
    const nextConv = listData.conversations[0] ?? null;
    setActiveConversation(nextConv);
    if (nextConv) {
      void loadConversationDetail(nextConv.id, false, false);
    } else {
      setMessages([]);
      setMobileChatOpen(false);
    }
    showToast(`Conversa ${res.conversation.protocol || ''} restaurada com sucesso.`);
  };

  const handleRefreshGioStatus = async () => {
    try {
      const res = await chatApi.getGioStatus();
      setAccess(res.access);
      setGioSummary(res.gio);
      setEcosystemApps(res.ecosystem_apps ?? []);
      showToast(
        res.gio.database.connected
          ? `Conectado ao GIO (${res.access.role_label}).`
          : 'Banco do GIO em stand-by (verifique conexão SEIOP).'
      );
    } catch {
      showToast('Não foi possível consultar o status do GIO.');
    }
  };

  // Tela de bloqueio de acesso (produção sem token Sanctum do site base do GIO)
  if (authBlocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0f1d] px-6 text-white">
        <div className="w-full max-w-md rounded-2xl border border-slate-700/70 bg-slate-900/95 p-8 text-center shadow-2xl">
          <div className="mb-4 flex items-end justify-center gap-1">
            <img
              src="/assets/LogoGioEmpresasBranca.svg?v=3"
              alt="GIO Empresas"
              className="h-10 w-auto object-contain"
            />
            <span
              aria-hidden="true"
              className="relative select-none text-[1.55rem] font-extrabold leading-none tracking-[0.02em] text-white"
            >
              EMP
              <span className="absolute left-0 top-[47%] h-[3.2px] w-[0.74rem] bg-white" />
            </span>
          </div>
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400">
            <i className="bi bi-shield-lock-fill text-2xl" />
          </div>
          <h1 className="text-lg font-extrabold text-white">Acesso Restrito — GIO Empresas</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">{authBlocked.message}</p>
          <a
            href={authBlocked.loginUrl}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-orange-400"
          >
            <i className="bi bi-box-arrow-in-right" />
            <span>Entrar pelo Portal Base do GIO</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen bg-gelo text-slate-900 transition-colors duration-200 dark:bg-gray-950 dark:text-slate-100">
      {/* Fundos Blueprint oficiais do GIO */}
      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-0 z-0 bg-cover bg-center opacity-30 transition-opacity duration-200 dark:hidden"
        style={{ backgroundImage: 'url("/white_blueprint_sheets_bg.jpg")' }}
      />
      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-0 z-0 hidden bg-cover bg-center opacity-35 transition-opacity duration-200 dark:block"
        style={{ backgroundImage: 'url("/blueprint_bg.jpg")' }}
      />

      <SidebarGio
        access={access}
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          setMobileChatOpen(false);
          if (view === 'chat' && listFilter === 'lixeira') {
            setListFilter('ativos');
          }
        }}
        activeSector={activeSector}
        onSelectSector={(sector) => {
          setActiveSector(sector);
          setMobileChatOpen(false);
          setListFilter((prev) => (prev === 'concluidos' || prev === 'lixeira' ? 'ativos' : prev));
        }}
        counts={counts}
        gioStats={gioSummary?.stats ?? null}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        darkMode={darkMode}
        onSetDarkMode={setDarkMode}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBarGio
          access={access}
          activeView={activeView}
          gio={gioSummary}
          ecosystemApps={ecosystemApps}
          simulation={simulation}
          onChangeSimulation={handleChangeSimulation}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNewCompany={() => handleOpenNewCompanyModal(null)}
          onRefreshGioStatus={handleRefreshGioStatus}
        />

        <main
          className={`nao-imprimir flex min-w-0 flex-1 flex-col ${
            activeView === 'chat' || activeView === 'concluidos'
              ? 'p-0 sm:p-4 lg:p-6'
              : 'p-3 sm:p-5 lg:p-6'
          }`}
        >
          {(activeView === 'chat' || activeView === 'concluidos') && (
            <div className="cartao-gio mx-auto flex h-[calc(100dvh-58px)] w-full max-w-[1600px] overflow-hidden rounded-none border-x-0 border-t-0 sm:h-[calc(100dvh-132px)] sm:min-h-[520px] sm:rounded-2xl sm:border lg:h-[calc(100dvh-140px)]">
              <ConversationList
                access={access}
                activeSector={activeSector}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                conclusionFilter={conclusionFilter}
                onConclusionFilterChange={setConclusionFilter}
                counts={counts}
                isConcludedView={isConcludedView}
                conversations={conversations}
                activeId={activeConversation?.id ?? null}
                search={search}
                onSearchChange={setSearch}
                onSelect={handleSelectConversation}
                onOpenNewCompany={() => handleOpenNewCompanyModal(null)}
                loading={loadingList}
                hiddenOnMobile={mobileChatOpen}
              />

              <ChatCanvas
                access={access}
                isConcludedView={isConcludedView || statusFilter === 'concluidos'}
                isTrashView={isTrashView}
                hiddenOnMobile={!mobileChatOpen}
                onBackMobile={() => setMobileChatOpen(false)}
                conversation={activeConversation}
                messages={messages}
                loadingMessages={loadingMessages}
                sending={sending}
                drawerOpen={drawerOpen}
                onToggleDrawer={() => setDrawerOpen((d) => !d)}
                onOpenForward={(sector = 'financas', reason = '') =>
                  setModalForwardState({ open: true, sector, reason })
                }
                onOpenClose={() => setModalCloseOpen(true)}
                onOpenScheduleVistoria={() => setModalVistoriaOpen(true)}
                onOpenNewCompany={() => handleOpenNewCompanyModal(null)}
                onSendMessage={handleSendMessage}
                onStartEditMessage={handleStartEditMessage}
                onCancelEditMessage={handleCancelEditMessage}
                onUpdateMessage={handleUpdateMessage}
                onDeleteMessage={handleDeleteMessage}
                onTrashConversation={handleTrashConversation}
                onRestoreConversation={handleRestoreConversation}
              />

              {activeConversation && (
                <ContractDrawer
                  access={access}
                  gioPortalUrl={gioSummary?.portal_url}
                  conversation={activeConversation}
                  open={drawerOpen}
                  onClose={() => setDrawerOpen(false)}
                />
              )}
            </div>
          )}

          {activeView === 'empresas' && access?.permissions.can_view_companies_directory && (
            <EmpresasGioView
              stats={gioSummary?.stats ?? null}
              onStartChat={(payload) => handleOpenNewCompanyModal(payload)}
            />
          )}

          {activeView === 'obras' && access?.permissions.can_view_all_projects && (
            <ObrasGioView
              access={access}
              onOpenConversation={(id) => void handleOpenConversationById(id)}
            />
          )}
        </main>

        <footer
          className={`nao-imprimir border-t border-gray-200/80 bg-white/75 px-4 py-2.5 text-center text-[11px] text-gray-500 backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900/75 dark:text-gray-400 sm:px-6 sm:py-3 sm:text-xs ${
            activeView === 'chat' || activeView === 'concluidos' ? 'hidden sm:block' : ''
          }`}
        >
          Copyright © 2026, Todos os direitos reservados · SEIOP · Governo do Estado do Rio de
          Janeiro · GIO Empresas
        </footer>
      </div>

      {/* Modais */}
      <ModalNovaEmpresa
        open={modalNewCompanyOpen}
        access={access}
        preselected={preselectedCompany}
        onClose={() => {
          setModalNewCompanyOpen(false);
          setPreselectedCompany(null);
        }}
        onSubmit={handleCompanyIntake}
      />

      {access?.permissions.can_forward_sector && (
        <ModalEncaminhar
          open={modalForwardState.open}
          conversation={activeConversation}
          initialSector={modalForwardState.sector}
          initialReason={modalForwardState.reason}
          onClose={() => setModalForwardState((s) => ({ ...s, open: false }))}
          onConfirm={handleForwardSector}
        />
      )}

      {access?.permissions.can_close_ticket && (
        <ModalConcluir
          open={modalCloseOpen}
          conversation={activeConversation}
          onClose={() => setModalCloseOpen(false)}
          onConfirm={handleCloseTicket}
        />
      )}

      {access?.permissions.can_reply && access.profile !== 'empresa' && (
        <ModalAgendarVistoria
          open={modalVistoriaOpen}
          conversation={activeConversation}
          onClose={() => setModalVistoriaOpen(false)}
          onSubmitMessage={async (formattedText) => {
            await handleSendMessage(formattedText, false, null);
            showToast('Agendamento de vistoria técnica enviado no atendimento.');
          }}
        />
      )}

      <PrintMemoSeiop conversation={activeConversation} messages={messages} />

      {toast && (
        <div
          role="status"
          className="nao-imprimir fixed bottom-3 left-3 right-3 z-[70] flex items-center gap-2 rounded-xl border border-[#005a92]/30 bg-[#005a92] px-4 py-2.5 text-xs font-bold text-white shadow-xl dark:border-sky-500/30 dark:bg-[#084b7a] sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-md animate-[surgir_0.25s_ease-out_both]"
        >
          <i className="bi bi-check-circle-fill shrink-0 text-emerald-300" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
