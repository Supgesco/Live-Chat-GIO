import axios from 'axios';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  captureRedirectToken,
  chatApi,
  clearGioToken,
  getGioToken,
  loadSimulationState,
  saveSimulationState,
} from '@/api/chatApi';
import { ChatCanvas } from '@/components/ChatCanvas';
import { ChatHistoryPanel } from '@/components/ChatHistoryPanel';
import { ContractDrawer } from '@/components/ContractDrawer';
import { ConversationList } from '@/components/ConversationList';
import { EmpresasGioView } from '@/components/EmpresasGioView';
import { LoginEmpresaPage } from '@/components/LoginEmpresaPage';
import { ModalAgendarVistoria } from '@/components/ModalAgendarVistoria';
import { ModalConcluir } from '@/components/ModalConcluir';
import { ModalEncaminhar } from '@/components/ModalEncaminhar';
import { ModalNovaEmpresa } from '@/components/ModalNovaEmpresa';
import { ObrasGioView } from '@/components/ObrasGioView';
import { PrintMemoSeiop } from '@/components/PrintMemoSeiop';
import { SeasonalDecorations } from '@/components/SeasonalDecorations';
import { SidebarGio } from '@/components/SidebarGio';
import { TopBarGio } from '@/components/TopBarGio';
import {
  loadSeasonalMode,
  resolveActiveSeasonalTheme,
  saveSeasonalMode,
  type SeasonalMode,
} from '@/constants/seasonalThemes';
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

  const isPathLogin = () => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.replace(/\/+$/, '');
    return p === '/login' || p === '/empresas/login';
  };

  const [loginRoute, setLoginRoute] = useState<boolean>(() => isPathLogin());
  const [sessionVersion, setSessionVersion] = useState(0);

  useEffect(() => {
    const onPopState = () => setLoginRoute(isPathLogin());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [darkMode, setDarkMode] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark')
  );
  const [seasonalMode, setSeasonalMode] = useState<SeasonalMode>(() => loadSeasonalMode());
  const handleChangeSeasonalMode = useCallback((next: SeasonalMode) => {
    setSeasonalMode(next);
    saveSeasonalMode(next);
  }, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );

  const [simulation, setSimulation] = useState<SimulationState>(() => loadSimulationState());
  const [access, setAccess] = useState<GioAccessContext | null>(null);
  const [authBlocked, setAuthBlocked] = useState<{ message: string; loginUrl: string } | null>(null);
  const canPreviewSeasonalThemes = Boolean(!loginRoute && !authBlocked && access?.is_admin);
  const effectiveSeasonalMode: SeasonalMode =
    canPreviewSeasonalThemes || seasonalMode === 'auto' || seasonalMode === 'off'
      ? seasonalMode
      : 'auto';
  const activeSeasonalTheme = useMemo(
    () => resolveActiveSeasonalTheme(effectiveSeasonalMode),
    [effectiveSeasonalMode]
  );

  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [chatSubTab, setChatSubTab] = useState<'conversas' | 'historico' | 'encaminhadas'>(
    'conversas'
  );
  const [lastHistorySubTab, setLastHistorySubTab] = useState<'historico' | 'encaminhadas'>(
    'historico'
  );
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
    setChatSubTab('conversas');
    setListFilter('ativos');
    setConclusionFilter('todos');
    setSearch('');
    setDebouncedSearch('');
    setActiveSector(
      next.profile === 'subfisco' || next.profile === 'consulta'
        ? 'subfisco'
        : next.profile === 'financas' ||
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
    if (!tokenReady || loginRoute) return;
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
          // Mantém aberta conversa encaminhada em modo histórico somente leitura (SUBFISCO)
          if (prev?.forwarded_out_history || (pendingId !== null && prev?.id === pendingId)) {
            return prev;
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
          if (getGioToken()?.startsWith('gioemp_')) {
            clearGioToken();
          }
          setAuthBlocked({
            message:
              err.response.data?.message ||
              'Faça login com o CNPJ ou e-mail corporativo da sua empresa para acessar o atendimento.',
            loginUrl: '/login',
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
    loginRoute,
    sessionVersion,
    simulation,
    querySector,
    statusFilter,
    activeConclusionFilter,
    debouncedSearch,
    loadConversationDetail,
  ]);

  // Polling leve (4.5s) para novas mensagens e status
  useEffect(() => {
    if (loginRoute || (activeView !== 'chat' && activeView !== 'concluidos') || authBlocked) return;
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
    loginRoute,
    activeView,
    querySector,
    statusFilter,
    activeConclusionFilter,
    debouncedSearch,
    activeConversation?.id,
    authBlocked,
  ]);

  const handleOpenCompanyLogin = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.history.pushState({}, '', '/login');
    }
    setLoginRoute(true);
  };

  const handleReturnFromLogin = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    setLoginRoute(false);
    setAuthBlocked(null);
    setSessionVersion((v) => v + 1);
  };

  const handleCompanyAuthenticated = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    setActiveView('chat');
    setActiveSector('todos');
    setListFilter('ativos');
    setConclusionFilter('todos');
    setActiveConversation(null);
    setMessages([]);
    setAuthBlocked(null);
    setLoginRoute(false);
    setSessionVersion((v) => v + 1);
  };

  const handleCompanyLogout = async () => {
    const token = getGioToken();
    if (token?.startsWith('gioemp_')) {
      await chatApi.companyLogout();
    }
    clearGioToken();
    setAccess(null);
    setConversations([]);
    setActiveConversation(null);
    setMessages([]);
    setMobileChatOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.history.replaceState({}, '', '/login');
    }
    setLoginRoute(true);
  };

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

  const clearReadOnlyHistoryConversation = useCallback(
    (restoreQueueFirst = false) => {
      pendingConversationIdRef.current = null;
      if (restoreQueueFirst) {
        const nextConv = conversations[0] ?? null;
        setActiveConversation(nextConv);
        if (nextConv) {
          void loadConversationDetail(nextConv.id, false, false);
        } else {
          setMessages([]);
        }
      } else {
        setActiveConversation(null);
        setMessages([]);
      }
    },
    [conversations, loadConversationDetail]
  );

  const handleOpenConversationById = async (
    conversationId: number,
    isClosedHint?: boolean,
    isTrashedHint?: boolean
  ) => {
    pendingConversationIdRef.current = conversationId;
    setChatSubTab('conversas');
    setSearch('');
    setDebouncedSearch('');
    setConclusionFilter('todos');
    if (isTrashedHint) {
      setActiveView('chat');
      setListFilter('lixeira');
    } else if (isClosedHint) {
      setActiveView('concluidos');
      setListFilter('ativos');
    } else {
      setActiveView('chat');
      setListFilter('ativos');
    }
    if (access?.permissions.can_view_all_conversations) {
      setActiveSector('todos');
    }
    setMobileChatOpen(true);
    try {
      const data = await chatApi.getConversation(conversationId, !isTrashedHint);
      setActiveConversation(data.conversation);
      setMessages(data.messages);
      if (data.counts) {
        setCounts(data.counts);
      }
      if (data.conversation.is_trashed) {
        setActiveView('chat');
        setListFilter('lixeira');
      } else if (data.conversation.forwarded_out_history) {
        setActiveView('chat');
        setListFilter('ativos');
      } else if (data.conversation.status === 'concluido') {
        setActiveView('concluidos');
      } else {
        setActiveView('chat');
        setListFilter('ativos');
      }
      pendingConversationIdRef.current = null;
    } catch {
      await loadConversationDetail(conversationId, false, !isTrashedHint);
    }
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

    const listData = await chatApi.listConversations(
      querySector,
      debouncedSearch,
      statusFilter,
      activeConclusionFilter
    );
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

  const handleToggleDarkModeSimple = () => {
    const next = !darkMode;
    document.documentElement.classList.toggle('dark', next);
    document.documentElement.style.colorScheme = next ? 'dark' : 'light';
    localStorage.setItem('sidebar-dark-mode', String(next));
    setDarkMode(next);
  };

  // Tela de Login para Empresas (rota /login ou acesso não autenticado — padrão oficial GIO)
  if (loginRoute || authBlocked) {
    return (
      <>
        <SeasonalDecorations theme={activeSeasonalTheme} />
        <LoginEmpresaPage
          noticeMessage={authBlocked?.message ?? null}
          canReturnToPanel={Boolean(loginRoute && !authBlocked && !getGioToken())}
          onReturnToPanel={handleReturnFromLogin}
          darkMode={darkMode}
          onToggleDarkMode={handleToggleDarkModeSimple}
          seasonalMode={effectiveSeasonalMode}
          activeSeasonalTheme={activeSeasonalTheme}
          onChangeSeasonalMode={handleChangeSeasonalMode}
          onAuthenticated={() => handleCompanyAuthenticated()}
        />
      </>
    );
  }

  return (
    <div className="relative flex min-h-screen bg-gelo text-slate-900 transition-colors duration-200 dark:bg-gray-950 dark:text-slate-100">
      <SeasonalDecorations theme={activeSeasonalTheme} />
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
          if (activeConversation?.forwarded_out_history) {
            clearReadOnlyHistoryConversation(view === 'chat');
          }
          setActiveView(view);
          setMobileChatOpen(false);
          setChatSubTab('conversas');
          if (view === 'chat' && (listFilter === 'lixeira' || listFilter === 'concluidos')) {
            setListFilter('ativos');
          }
        }}
        activeSector={activeSector}
        onSelectSector={(sector) => {
          if (activeConversation?.forwarded_out_history) {
            clearReadOnlyHistoryConversation(true);
          }
          setActiveSector(sector);
          setMobileChatOpen(false);
          setChatSubTab('conversas');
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
        activeSeasonalTheme={activeSeasonalTheme}
        onLogout={handleCompanyLogout}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBarGio
          access={access}
          activeView={activeView}
          gio={gioSummary}
          ecosystemApps={ecosystemApps}
          simulation={simulation}
          seasonalMode={effectiveSeasonalMode}
          activeSeasonalTheme={activeSeasonalTheme}
          onChangeSeasonalMode={handleChangeSeasonalMode}
          onChangeSimulation={handleChangeSimulation}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNewCompany={() => handleOpenNewCompanyModal(null)}
          onRefreshGioStatus={handleRefreshGioStatus}
          onOpenCompanyLogin={handleOpenCompanyLogin}
          onLogout={handleCompanyLogout}
        />

        <main
          className={`nao-imprimir flex min-w-0 flex-1 flex-col ${
            activeView === 'chat' || activeView === 'concluidos'
              ? 'p-0 sm:p-4 lg:p-6'
              : 'p-3 sm:p-5 lg:p-6'
          }`}
        >
          {(activeView === 'chat' || activeView === 'concluidos') && (
            <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2.5 sm:gap-3">
              {/* Alternador interno na aba Atendimento Online: Conversas | Histórico de Atendimentos (ativos, concluídos e excluídos) */}
              {!isConcludedView && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2.5 sm:px-0 sm:pt-0">
                  <div className="inline-flex flex-wrap rounded-xl border border-slate-200/90 bg-white/90 p-1 shadow-2xs dark:border-gray-800 dark:bg-gray-900/90">
                    <button
                      type="button"
                      onClick={() => {
                        setChatSubTab('conversas');
                        if (
                          activeConversation?.forwarded_out_history ||
                          (activeConversation &&
                            !conversations.some((c) => c.id === activeConversation.id))
                        ) {
                          clearReadOnlyHistoryConversation(true);
                        }
                      }}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                        chatSubTab === 'conversas'
                          ? 'bg-[#005a92] text-white shadow-xs dark:bg-[#075f9a]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-gray-800 dark:hover:text-white',
                      ].join(' ')}
                    >
                      <i className="bi bi-chat-dots-fill text-xs" />
                      <span>Conversas</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-extrabold ${
                          chatSubTab === 'conversas'
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-slate-300'
                        }`}
                      >
                        {counts.todos}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (activeConversation?.forwarded_out_history) {
                          clearReadOnlyHistoryConversation(false);
                        }
                        setLastHistorySubTab('historico');
                        setChatSubTab('historico');
                        setMobileChatOpen(false);
                      }}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                        chatSubTab === 'historico'
                          ? 'bg-[#005a92] text-white shadow-xs dark:bg-[#075f9a]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-gray-800 dark:hover:text-white',
                      ].join(' ')}
                    >
                      <i className="bi bi-clock-history text-xs" />
                      <span>Histórico de Atendimentos</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-extrabold ${
                          chatSubTab === 'historico'
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-slate-300'
                        }`}
                      >
                        {counts.todos +
                          counts.concluidos +
                          (access?.permissions.can_view_trash ? counts.lixeira : 0)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (activeConversation?.forwarded_out_history) {
                          clearReadOnlyHistoryConversation(false);
                        }
                        setLastHistorySubTab('encaminhadas');
                        setChatSubTab('encaminhadas');
                        setMobileChatOpen(false);
                      }}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                        chatSubTab === 'encaminhadas'
                          ? 'bg-[#005a92] text-white shadow-xs dark:bg-[#075f9a]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-gray-800 dark:hover:text-white',
                      ].join(' ')}
                    >
                      <i className="bi bi-arrow-left-right text-xs" />
                      <span>Conversas Encaminhadas</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-extrabold ${
                          chatSubTab === 'encaminhadas'
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-slate-300'
                        }`}
                      >
                        {counts.encaminhadas_total ?? counts.encaminhados_historico ?? 0}
                      </span>
                    </button>
                  </div>

                  {chatSubTab === 'historico' && (
                    <span className="hidden text-[11px] text-slate-500 dark:text-slate-400 md:inline">
                      Histórico unificado de atendimentos em andamento, concluídos e arquivados.
                    </span>
                  )}
                  {chatSubTab === 'encaminhadas' && (
                    <span className="hidden text-[11px] text-slate-500 dark:text-slate-400 md:inline">
                      Trilha de conversas encaminhadas entre setores da SEIOP.
                    </span>
                  )}
                </div>
              )}

              {!isConcludedView &&
              (chatSubTab === 'historico' || chatSubTab === 'encaminhadas') ? (
                <ChatHistoryPanel
                  section={chatSubTab}
                  access={access}
                  counts={counts}
                  onOpenConversation={(id, isClosed, isTrashed) =>
                    void handleOpenConversationById(id, isClosed, isTrashed)
                  }
                />
              ) : (
                <div
                  className={`cartao-gio flex w-full overflow-hidden rounded-none border-x-0 border-t-0 sm:rounded-2xl sm:border ${
                    isConcludedView
                      ? 'h-[calc(100dvh-58px)] sm:h-[calc(100dvh-132px)] sm:min-h-[520px] lg:h-[calc(100dvh-140px)]'
                      : 'h-[calc(100dvh-110px)] sm:h-[calc(100dvh-184px)] sm:min-h-[490px] lg:h-[calc(100dvh-194px)]'
                  }`}
                >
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
                    onBackToHistory={() => {
                      clearReadOnlyHistoryConversation(false);
                      setActiveView('chat');
                      setChatSubTab(lastHistorySubTab);
                      setMobileChatOpen(false);
                    }}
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
