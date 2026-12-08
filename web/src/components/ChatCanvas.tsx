import React, { useEffect, useRef, useState } from 'react';
import { buildAttachmentUrl, extractApiError } from '@/api/chatApi';
import { HtmlFormatToolbar } from '@/components/HtmlFormatToolbar';
import { getSectorStyle } from '@/constants/sectors';
import type { ChatMessage, Conversation, GioAccessContext } from '@/types';
import { containsHtmlMarkup, sanitizeChatHtml } from '@/utils/safeHtml';

interface ChatCanvasProps {
  access: GioAccessContext | null;
  isConcludedView?: boolean;
  isTrashView?: boolean;
  hiddenOnMobile?: boolean;
  onBackMobile?: () => void;
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  sending: boolean;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onOpenForward: (defaultSector?: 'financas' | 'projetos', defaultReason?: string) => void;
  onOpenClose: () => void;
  onOpenScheduleVistoria: () => void;
  onOpenNewCompany: () => void;
  onSendMessage: (content: string, asCompany: boolean, file: File | null) => Promise<void>;
  onStartEditMessage: (messageId: number) => Promise<number>;
  onCancelEditMessage: (messageId: number) => Promise<number>;
  onUpdateMessage: (messageId: number, content: string) => Promise<number | undefined>;
  onDeleteMessage: (messageId: number) => Promise<void>;
  onTrashConversation: (conversationId: number) => Promise<void>;
  onRestoreConversation: (conversationId: number) => Promise<void>;
  onForceDeleteConversation: (conversationId: number) => Promise<void>;
}

const MESSAGE_EDIT_WINDOW_SEC = 30;

export const ChatCanvas: React.FC<ChatCanvasProps> = ({
  access,
  isConcludedView = false,
  isTrashView = false,
  hiddenOnMobile = false,
  onBackMobile,
  conversation,
  messages,
  loadingMessages,
  sending,
  drawerOpen,
  onToggleDrawer,
  onOpenForward,
  onOpenClose,
  onOpenScheduleVistoria,
  onOpenNewCompany,
  onSendMessage,
  onStartEditMessage,
  onCancelEditMessage,
  onUpdateMessage,
  onDeleteMessage,
  onTrashConversation,
  onRestoreConversation,
  onForceDeleteConversation,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const canForward = access?.permissions.can_forward_sector ?? false;
  const canClose = access?.permissions.can_close_ticket ?? false;
  const canOpenChat = access?.permissions.can_open_chat ?? false;
  const canReply = access?.permissions.can_reply ?? false;
  const canDeleteInactive = access?.permissions.can_delete_inactive_conversation ?? false;

  const [content, setContent] = useState('');
  const [htmlMode, setHtmlMode] = useState(false);
  const [htmlPreview, setHtmlPreview] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [remainingByMsgId, setRemainingByMsgId] = useState<Record<number, number>>({});
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editPreview, setEditPreview] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<number | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<number | null>(null);
  const [confirmTrashConv, setConfirmTrashConv] = useState(false);
  const [confirmPermanentDelete, setConfirmPermanentDelete] = useState(false);
  const [trashActionBusy, setTrashActionBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);

  // Sincroniza segundos restantes a partir do servidor (sem sobrescrever mensagem atualmente em edição/confirmação pausada)
  useEffect(() => {
    const now = Date.now();
    setRemainingByMsgId((prev) => {
      const next: Record<number, number> = {};
      for (const msg of messages) {
        if ((msg.id === editingMsgId || msg.id === confirmDeleteMsgId) && prev[msg.id] !== undefined) {
          next[msg.id] = prev[msg.id];
          continue;
        }
        if (typeof msg.edit_remaining_seconds === 'number') {
          next[msg.id] = Math.max(0, msg.edit_remaining_seconds);
        } else {
          const createdMs = new Date(msg.created_at).getTime();
          const elapsed = Number.isNaN(createdMs) ? 999 : Math.floor((now - createdMs) / 1000);
          next[msg.id] = Math.max(0, MESSAGE_EDIT_WINDOW_SEC - Math.max(0, elapsed));
        }
      }
      return next;
    });
  }, [messages, editingMsgId, confirmDeleteMsgId]);

  const hasTickingMessage = messages.some((msg) => {
    if (msg.user_id === 0) return false;
    if (msg.id === editingMsgId || msg.id === confirmDeleteMsgId) return false;
    const isAttendantMsg = msg.user_id === 1;
    const isMine = isEmpresa ? !isAttendantMsg : isAttendantMsg;
    return isMine && (remainingByMsgId[msg.id] ?? 0) > 0;
  });

  // Conta apenas mensagens que NÃO estão em edição (pausa automática ao clicar em Editar)
  useEffect(() => {
    if (!hasTickingMessage) return;
    const timer = window.setInterval(() => {
      setRemainingByMsgId((prev) => {
        let changed = false;
        const next: Record<number, number> = { ...prev };
        for (const [idStr, sec] of Object.entries(prev)) {
          const id = Number(idStr);
          if (id === editingMsgId || id === confirmDeleteMsgId) continue;
          if (sec > 0) {
            next[id] = sec - 1;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasTickingMessage, editingMsgId, confirmDeleteMsgId]);

  useEffect(() => {
    setSendError(null);
    setEditingMsgId(null);
    setEditPreview(false);
    setEditError(null);
    setHtmlPreview(false);
    setConfirmDeleteMsgId(null);
    setConfirmTrashConv(false);
    setConfirmPermanentDelete(false);
  }, [conversation?.id]);

  const handleStartEdit = async (msg: ChatMessage) => {
    const localRemaining = remainingByMsgId[msg.id] ?? 0;
    if (localRemaining <= 0) return;

    const prevPausedId = editingMsgId ?? confirmDeleteMsgId;
    if (prevPausedId !== null && prevPausedId !== msg.id) {
      void onCancelEditMessage(prevPausedId).catch(() => {});
    }

    setEditingMsgId(msg.id);
    setEditingText(msg.content);
    setEditPreview(false);
    setEditError(null);
    setConfirmDeleteMsgId(null);

    try {
      const serverRemaining = await onStartEditMessage(msg.id);
      setRemainingByMsgId((prev) => ({ ...prev, [msg.id]: Math.max(1, serverRemaining) }));
    } catch (err) {
      setEditingMsgId(null);
      setEditingText('');
      setSendError(extractApiError(err, 'O prazo de 30 segundos para iniciar a edição expirou.'));
    }
  };

  const handleCancelEdit = async (msgId: number) => {
    setEditingMsgId(null);
    setEditingText('');
    setEditPreview(false);
    setEditError(null);
    try {
      const resumedRemaining = await onCancelEditMessage(msgId);
      setRemainingByMsgId((prev) => ({ ...prev, [msgId]: Math.max(0, resumedRemaining) }));
    } catch {
      // Ignora erro ao retomar timer no cancelamento
    }
  };

  const handleStartDelete = async (msg: ChatMessage) => {
    const localRemaining = remainingByMsgId[msg.id] ?? 0;
    if (localRemaining <= 0) return;

    const prevPausedId = editingMsgId ?? confirmDeleteMsgId;
    if (prevPausedId !== null && prevPausedId !== msg.id) {
      void onCancelEditMessage(prevPausedId).catch(() => {});
    }

    setConfirmDeleteMsgId(msg.id);
    setEditingMsgId(null);
    setEditingText('');
    setEditError(null);

    try {
      const serverRemaining = await onStartEditMessage(msg.id);
      setRemainingByMsgId((prev) => ({ ...prev, [msg.id]: Math.max(1, serverRemaining) }));
    } catch (err) {
      setConfirmDeleteMsgId(null);
      setSendError(extractApiError(err, 'O prazo de 30 segundos para excluir esta mensagem expirou.'));
    }
  };

  const handleCancelDelete = async (msgId: number) => {
    setConfirmDeleteMsgId(null);
    try {
      const resumedRemaining = await onCancelEditMessage(msgId);
      setRemainingByMsgId((prev) => ({ ...prev, [msgId]: Math.max(0, resumedRemaining) }));
    } catch {
      // Ignora erro ao retomar timer no cancelamento
    }
  };

  const handleSaveEdit = async (msgId: number) => {
    const trimmed = editingText.trim();
    if (!trimmed || editSaving) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const resumedRemaining = await onUpdateMessage(msgId, trimmed);
      setEditingMsgId(null);
      setEditingText('');
      if (typeof resumedRemaining === 'number') {
        setRemainingByMsgId((prev) => ({ ...prev, [msgId]: Math.max(0, resumedRemaining) }));
      }
    } catch (err) {
      setEditError(extractApiError(err, 'Não foi possível editar a mensagem.'));
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async (msgId: number) => {
    if (deletingMsgId !== null) return;
    setDeletingMsgId(msgId);
    setEditError(null);
    try {
      await onDeleteMessage(msgId);
      setConfirmDeleteMsgId(null);
      if (editingMsgId === msgId) setEditingMsgId(null);
    } catch (err) {
      setSendError(extractApiError(err, 'Não foi possível excluir a mensagem.'));
      setConfirmDeleteMsgId(null);
    } finally {
      setDeletingMsgId(null);
    }
  };

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && !selectedFile) || sending) return;
    const text = content.trim();
    const file = selectedFile;
    setSendError(null);
    try {
      await onSendMessage(text, isEmpresa, file);
      setContent('');
      setHtmlPreview(false);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setSendError(extractApiError(err, 'Não foi possível enviar a mensagem.'));
    }
  };

  const handleMoveToTrash = async () => {
    if (!conversation || trashActionBusy) return;
    setTrashActionBusy(true);
    setSendError(null);
    try {
      await onTrashConversation(conversation.id);
      setConfirmTrashConv(false);
    } catch (err) {
      setSendError(extractApiError(err, 'Não foi possível mover a conversa para a lixeira.'));
    } finally {
      setTrashActionBusy(false);
    }
  };

  const handleRestoreFromTrash = async () => {
    if (!conversation || trashActionBusy) return;
    setTrashActionBusy(true);
    setSendError(null);
    try {
      await onRestoreConversation(conversation.id);
      setConfirmPermanentDelete(false);
    } catch (err) {
      setSendError(extractApiError(err, 'Não foi possível restaurar a conversa.'));
    } finally {
      setTrashActionBusy(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!conversation || trashActionBusy) return;
    setTrashActionBusy(true);
    setSendError(null);
    try {
      await onForceDeleteConversation(conversation.id);
      setConfirmPermanentDelete(false);
    } catch (err) {
      setSendError(extractApiError(err, 'Não foi possível excluir permanentemente a conversa.'));
    } finally {
      setTrashActionBusy(false);
    }
  };

  if (!conversation) {
    const emptyWrapperClass = `${
      hiddenOnMobile ? 'hidden md:flex' : 'flex'
    } flex-1 flex-col items-center justify-center bg-white p-6 text-center dark:bg-[#111827] sm:p-8`;

    if (isTrashView) {
      return (
        <section className={emptyWrapperClass}>
          <div className="w-full max-w-md space-y-4 animate-troca-setor">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-red-100 bg-red-50 text-red-600 shadow-xs dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400">
              <i className="bi bi-trash3 text-3xl" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Lixeira de Atendimentos
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Selecione um chat inativo ou conversa sem mensagens na lista à esquerda para
                consultar, restaurar ou excluir permanentemente.
              </p>
            </div>
            {onBackMobile && (
              <button
                type="button"
                onClick={onBackMobile}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 md:hidden cursor-pointer"
              >
                <i className="bi bi-arrow-left" />
                <span>Voltar para a lista</span>
              </button>
            )}
          </div>
        </section>
      );
    }

    if (isConcludedView) {
      return (
        <section className={emptyWrapperClass}>
          <div className="w-full max-w-md space-y-4 animate-troca-setor">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-600 shadow-xs dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400">
              <i className="bi bi-check2-circle text-3xl" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Arquivo de Chats Concluídos
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Selecione um atendimento encerrado na lista à esquerda para visualizar o histórico
                completo de mensagens, anexos, trilha de encaminhamentos e o despacho final.
              </p>
            </div>
            {onBackMobile && (
              <button
                type="button"
                onClick={onBackMobile}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 md:hidden cursor-pointer"
              >
                <i className="bi bi-arrow-left" />
                <span>Voltar para a lista</span>
              </button>
            )}
          </div>
        </section>
      );
    }

    return (
      <section className={emptyWrapperClass}>
        <div className="w-full max-w-md space-y-5 animate-[surgir_0.35s_ease-out_both]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-100 bg-sky-50 text-[#005a92] shadow-xs dark:border-slate-700 dark:bg-[#1a2234] dark:text-sky-400">
            <i className="bi bi-buildings text-3xl" />
          </div>

          <div>
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              {isEmpresa
                ? `Canal Privado · ${access?.empresa?.nome_empresa}`
                : 'GIO Empresas · Canal Empresa ⇄ SUBFISCO'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {isEmpresa
                ? 'Inicie seu atendimento online diretamente com a equipe da SUBFISCO. Suas conversas são privadas e visíveis somente para sua empresa e os setores responsáveis da SEIOP.'
                : 'As empresas contratadas iniciam o atendimento online diretamente com a SUBFISCO. Após a triagem técnica, a equipe responde ou encaminha formalmente para o setor competente.'}
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-left text-xs dark:border-slate-800 dark:bg-[#1a2234]">
            <div className="flex items-center gap-2.5 font-semibold text-sky-700 dark:text-sky-300">
              <i className="bi bi-1-circle-fill" />
              <span>Entrada obrigatória: Empresa ⇄ SUBFISCO</span>
            </div>
            <div className="flex items-center gap-2.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <i className="bi bi-2-circle-fill" />
              <span>Encaminhamento auditado para Finanças, Projetos, Jurídico ou Protocolo</span>
            </div>
            <div className="flex items-center gap-2.5 font-semibold text-amber-700 dark:text-amber-300">
              <i className="bi bi-shield-lock-fill" />
              <span>Isolamento garantido por perfil de acesso do GIO</span>
            </div>
          </div>

          {canOpenChat && (
            <button
              type="button"
              onClick={onOpenNewCompany}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#005a92] px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#075f9a] active:scale-[0.99] cursor-pointer"
            >
              <i className="bi bi-plus-circle-fill text-sm" />
              {isEmpresa ? 'Iniciar Novo Atendimento SUBFISCO' : 'Entrar em contato com empresa'}
            </button>
          )}
        </div>
      </section>
    );
  }

  const sector = getSectorStyle(conversation.current_sector);
  const isClosed = conversation.status === 'concluido';
  const isTrashed = Boolean(conversation.is_trashed);
  const canMoveToTrash = canDeleteInactive && Boolean(conversation.can_move_to_trash) && !isTrashed;

  return (
    <section
      className={`${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      } min-w-0 flex-1 flex-col bg-white dark:bg-[#111827]`}
    >
      {/* Cabeçalho da Conversa Ativa */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-[#111827] sm:gap-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Voltar para lista de atendimentos"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden cursor-pointer"
            >
              <i className="bi bi-arrow-left text-sm" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="truncate text-xs font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-sm">
                {conversation.title}
              </h2>
              {conversation.protocol && (
                <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 sm:inline">
                  {conversation.protocol}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold sm:px-2 sm:text-[10px] ${sector.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${sector.dotColor}`} />
                {sector.nome}
              </span>
              {isTrashed && (
                <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                  <i className="bi bi-trash3-fill" />
                  Na Lixeira
                </span>
              )}
              {!isTrashed && isClosed && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <i className="bi bi-check-circle-fill" />
                  Concluído
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">
              {conversation.subtitle}
              {conversation.processo_sei ? ` · ${conversation.processo_sei}` : ''}
            </p>
          </div>
        </div>

        {/* Botões de Ação (restritos ao perfil autenticado) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {canForward && !isClosed && !isTrashed && (
            <button
              type="button"
              onClick={() => onOpenForward()}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 sm:px-3 cursor-pointer"
              title="Encaminhar atendimento para outro setor SEIOP"
            >
              <i className="bi bi-arrow-left-right" />
              <span className="hidden md:inline">Encaminhar Setor</span>
            </button>
          )}

          {canClose && !isClosed && !isTrashed && (
            <button
              type="button"
              onClick={onOpenClose}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-3 cursor-pointer"
              title="Concluir atendimento"
            >
              <i className="bi bi-check2-circle text-emerald-600 dark:text-emerald-400" />
              <span className="hidden lg:inline">Concluir</span>
            </button>
          )}

          {canMoveToTrash && (
            <button
              type="button"
              onClick={() => setConfirmTrashConv((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 text-xs font-bold text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 sm:px-3 cursor-pointer"
              title={`Excluir chat (${conversation.trash_reason || 'Inativo ou sem mensagens'}) — envia para a Lixeira`}
            >
              <i className="bi bi-trash3" />
              <span className="hidden lg:inline">Excluir</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            title="Imprimir / Exportar Memorando SEIOP"
          >
            <i className="bi bi-printer" />
            <span className="hidden xl:inline">Imprimir SEIOP</span>
          </button>

          <button
            type="button"
            onClick={onToggleDrawer}
            className={[
              'flex h-8 w-8 items-center justify-center rounded-xl border transition cursor-pointer',
              drawerOpen
                ? 'border-[#005a92]/30 bg-sky-50 text-[#005a92] dark:border-sky-500/40 dark:bg-sky-950/60 dark:text-sky-300'
                : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800',
            ].join(' ')}
            title="Ficha do Contrato GIO e Trilha de Auditoria"
          >
            <i className="bi bi-layout-sidebar-reverse text-sm" />
          </button>
        </div>
      </div>

      {/* Confirmação inline para Administrador mover chat inativo/vazio para a Lixeira */}
      {confirmTrashConv && canMoveToTrash && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50/90 px-4 py-2.5 text-xs dark:border-red-900/60 dark:bg-red-950/40 animate-troca-setor">
          <div className="flex items-center gap-2 text-red-800 dark:text-red-200">
            <i className="bi bi-trash3-fill shrink-0 text-red-600 dark:text-red-400" />
            <span>
              <strong>Mover para a Lixeira?</strong>{' '}
              <span className="opacity-85">
                ({conversation.trash_reason || 'Chat inativo / sem mensagens'} — você poderá
                restaurar depois pelo filtro Lixeira).
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmTrashConv(false)}
              className="rounded-lg px-3 py-1 font-semibold text-slate-600 transition hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={trashActionBusy}
              onClick={() => void handleMoveToTrash()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1 font-bold text-white shadow-2xs transition hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              <i className={`bi ${trashActionBusy ? 'bi-arrow-repeat animate-spin' : 'bi-trash3'}`} />
              <span>{trashActionBusy ? 'Movendo…' : 'Mover para Lixeira'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Feed de Mensagens */}
      <div
        key={conversation.id}
        className="animate-troca-setor flex-1 space-y-3.5 overflow-y-auto bg-slate-50/50 px-3 py-3.5 dark:bg-[#0a0f1d]/75 sm:space-y-4 sm:px-5 sm:py-5"
      >
        {loadingMessages && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            <i className="bi bi-arrow-repeat mr-2 animate-spin" />
            Carregando histórico do atendimento…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-400 shadow-2xs dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-500">
              <i className="bi bi-chat-square-text text-lg" />
            </div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Conversa sem mensagens
            </p>
            <p className="mt-1 max-w-xs text-[11px] text-slate-500 dark:text-slate-400">
              Nenhuma mensagem registrada ainda nesta conversa. Envie uma mensagem abaixo para
              continuar o atendimento.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.user_id === 0) {
              return (
                <div key={msg.id} className="my-2 flex justify-center">
                  <div className="max-w-lg rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-2.5 text-center shadow-2xs dark:border-amber-900/60 dark:bg-amber-950/35">
                    <div className="mb-0.5 flex items-center justify-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                      <i className="bi bi-shield-lock-fill text-amber-600 dark:text-amber-400" />
                      <span>Registro de Auditoria SEIOP</span>
                    </div>
                    <p className="whitespace-pre-wrap text-xs font-medium leading-relaxed text-amber-950 dark:text-amber-100">
                      {msg.content}
                    </p>
                    <span className="mt-1 block font-mono text-[9.5px] text-amber-700/80 dark:text-amber-400">
                      {msg.date_time}
                    </span>
                  </div>
                </div>
              );
            }

            // Alinha à direita as mensagens do próprio lado autenticado (Empresa vê suas msgs à direita; Staff vê msgs do atendente à direita)
            const isAttendantMsg = msg.user_id === 1;
            const isMine = isEmpresa ? !isAttendantMsg : isAttendantMsg;
            const remainingSec =
              isMine && !isClosed && !isTrashed && canReply ? (remainingByMsgId[msg.id] ?? 0) : 0;
            const isEditingThis = editingMsgId === msg.id && isMine && !isClosed && !isTrashed && canReply;
            const isConfirmingDelete =
              confirmDeleteMsgId === msg.id && isMine && !isClosed && !isTrashed && canReply;
            const canClickActionBtn = remainingSec > 0 && !isEditingThis && !isConfirmingDelete;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-1.5 px-1 text-[11px]">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {msg.author_name}
                  </span>
                  {msg.author_role && (
                    <span className="text-slate-400 dark:text-slate-500">· {msg.author_role}</span>
                  )}

                  {canClickActionBtn && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-2xs dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-300">
                      <span className="font-mono text-[9.5px] text-amber-600 dark:text-amber-400">
                        {remainingSec}s
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleStartEdit(msg)}
                        title="Editar mensagem (o cronômetro pausa durante a edição)"
                        className="inline-flex items-center gap-0.5 rounded px-1 text-[#005a92] transition hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/50 cursor-pointer"
                      >
                        <i className="bi bi-pencil-square" />
                        <span>Editar</span>
                      </button>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <button
                        type="button"
                        onClick={() => void handleStartDelete(msg)}
                        title="Excluir mensagem (30s para clicar; o cronômetro pausa na confirmação)"
                        className="inline-flex items-center gap-0.5 rounded px-1 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        <i className="bi bi-trash3" />
                        <span>Excluir</span>
                      </button>
                    </span>
                  )}

                  {isConfirmingDelete && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[10px] font-bold text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                      <span>Excluir mensagem?</span>
                      <button
                        type="button"
                        disabled={deletingMsgId === msg.id}
                        onClick={() => void handleConfirmDelete(msg.id)}
                        className="rounded bg-red-600 px-1.5 py-0.5 text-white transition hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        {deletingMsgId === msg.id ? '…' : 'Sim'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancelDelete(msg.id)}
                        className="rounded px-1 text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
                      >
                        Não
                      </button>
                    </span>
                  )}
                </div>

                <div
                  className={[
                    'rounded-2xl shadow-2xs transition-all duration-200',
                    isEditingThis
                      ? 'w-full max-w-full px-3.5 py-3.5 sm:max-w-[94%] sm:px-5 sm:py-4 lg:max-w-[90%]'
                      : 'max-w-[90%] px-3.5 py-2.5 sm:max-w-[75%] sm:px-4 lg:max-w-[70%]',
                    isMine
                      ? isEmpresa
                        ? 'rounded-br-sm bg-emerald-600 text-white dark:bg-emerald-700'
                        : 'rounded-br-sm bg-[#005a92] text-white dark:bg-[#084b7a]'
                      : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-800 dark:border-slate-700/80 dark:bg-[#1a2234] dark:text-slate-100',
                  ].join(' ')}
                >
                  {isEditingThis ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/20 pb-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-white">
                          <i className="bi bi-pencil-square" />
                          <span>Editando mensagem</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-amber-200">
                          <i className="bi bi-pause-circle-fill" />
                          <span>Tempo pausado · {remainingSec}s restantes</span>
                        </span>
                      </div>

                      <HtmlFormatToolbar
                        variant="bubble"
                        value={editingText}
                        onChange={(next) => {
                          setEditingText(next);
                          if (editError) setEditError(null);
                        }}
                        textareaRef={editTextareaRef}
                        previewOpen={editPreview}
                        onTogglePreview={() => setEditPreview((v) => !v)}
                      />

                      {editPreview ? (
                        <div className="min-h-[150px] w-full rounded-xl border border-white/30 bg-white/15 p-3.5 text-sm leading-relaxed text-white">
                          {editingText.trim() ? (
                            <div
                              className="chat-html chat-html-mine"
                              dangerouslySetInnerHTML={{ __html: sanitizeChatHtml(editingText) }}
                            />
                          ) : (
                            <span className="italic text-white/70">Nada para pré-visualizar…</span>
                          )}
                        </div>
                      ) : (
                        <textarea
                          ref={editTextareaRef}
                          rows={6}
                          autoFocus
                          value={editingText}
                          onChange={(e) => {
                            setEditingText(e.target.value);
                            if (editError) setEditError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              void handleCancelEdit(msg.id);
                            }
                          }}
                          className="min-h-[150px] w-full resize-y rounded-xl border border-white/30 bg-white p-3.5 text-sm leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                        />
                      )}

                      {editError && (
                        <p className="rounded-lg bg-red-600/95 px-3 py-1.5 text-[11px] font-semibold text-white">
                          {editError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="text-white/80">
                          O cronômetro retomará a contagem ao salvar ou cancelar.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCancelEdit(msg.id)}
                            className="rounded-xl bg-white/15 px-3.5 py-1.5 font-semibold text-white transition hover:bg-white/25 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={editSaving || !editingText.trim()}
                            onClick={() => void handleSaveEdit(msg.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-1.5 font-bold text-slate-900 shadow-xs transition hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                          >
                            <i className={`bi ${editSaving ? 'bi-arrow-repeat animate-spin' : 'bi-check-lg'}`} />
                            <span>{editSaving ? 'Salvando…' : 'Salvar Edição'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : containsHtmlMarkup(msg.content) ? (
                    <div
                      className={`chat-html ${isMine ? 'chat-html-mine' : ''} text-xs leading-relaxed sm:text-[13.5px]`}
                      dangerouslySetInnerHTML={{ __html: sanitizeChatHtml(msg.content) }}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap break-words text-xs leading-relaxed sm:text-[13.5px]">
                      {msg.content}
                    </p>
                  )}

                  {msg.attachments.length > 0 && (
                    <div
                      className={`mt-2.5 space-y-1.5 border-t pt-2 ${
                        isMine ? 'border-white/20' : 'border-slate-100 dark:border-slate-700'
                      }`}
                    >
                      {msg.attachments.map((att) => (
                        <div
                          key={att.id}
                          className={`flex items-center gap-2.5 rounded-xl p-2 text-xs ${
                            isMine ? 'bg-white/10' : 'bg-slate-50 dark:bg-slate-800/80'
                          }`}
                        >
                          <i
                            className={`bi bi-file-earmark-arrow-down-fill text-base ${
                              isMine ? 'text-sky-100' : 'text-[#005a92] dark:text-sky-400'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <span className="block truncate font-bold">{att.file_name}</span>
                            <span className="font-mono text-[10px] opacity-75">
                              {att.file_size} · {att.file_type.toUpperCase()}
                            </span>
                          </div>
                          <a
                            href={buildAttachmentUrl(att.url)}
                            target="_blank"
                            rel="noreferrer"
                            className={`rounded-lg px-2.5 py-1 text-[10.5px] font-bold transition ${
                              isMine
                                ? 'bg-white/20 text-white hover:bg-white/30'
                                : 'bg-[#005a92] text-white hover:bg-[#075f9a]'
                            }`}
                          >
                            Abrir
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] ${
                      isMine ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {msg.is_edited && <span className="italic opacity-80">editada ·</span>}
                    <span>{msg.time}</span>
                    {isMine && <i className="bi bi-check2-all text-white/85" />}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Composer de Mensagem (ou banner de Lixeira / Concluído / Somente Leitura) */}
      {isTrashed ? (
        <div className="border-t border-red-200/80 bg-red-50/80 px-4 py-3 dark:border-red-900/60 dark:bg-red-950/35 sm:px-5 sm:py-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs font-semibold text-red-800 dark:text-red-200">
              <i className="bi bi-trash3-fill mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <span>
                <strong>Conversa na Lixeira</strong>
                {conversation.deleted_at_formatted
                  ? ` (excluída em ${conversation.deleted_at_formatted})`
                  : ''}
                {' — '}você pode restaurar este atendimento ou excluí-lo permanentemente.
              </span>
            </div>

            {canDeleteInactive && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={trashActionBusy}
                  onClick={() => void handleRestoreFromTrash()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <i className={`bi ${trashActionBusy ? 'bi-arrow-repeat animate-spin' : 'bi-arrow-counterclockwise'}`} />
                  <span>Restaurar conversa</span>
                </button>

                {confirmPermanentDelete ? (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-2.5 py-1 text-xs font-bold text-red-700 dark:border-red-800 dark:bg-slate-900 dark:text-red-300">
                    <span>Apagar de vez?</span>
                    <button
                      type="button"
                      disabled={trashActionBusy}
                      onClick={() => void handlePermanentDelete()}
                      className="rounded-lg bg-red-600 px-2.5 py-1 text-white transition hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    >
                      Sim
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPermanentDelete(false)}
                      className="rounded-lg px-2 py-1 text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
                    >
                      Não
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={trashActionBusy}
                    onClick={() => setConfirmPermanentDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/60 cursor-pointer"
                  >
                    <i className="bi bi-x-octagon" />
                    <span>Excluir permanentemente</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : isClosed ? (
        <div className="border-t border-emerald-200/70 bg-emerald-50/70 px-4 py-3 dark:border-emerald-900/60 dark:bg-emerald-950/30 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <i className="bi bi-check-circle-fill shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong>Atendimento concluído</strong> — conversa arquivada em modo de visualização
              (consulte o histórico, anexos ou utilize <em>Imprimir SEIOP</em>).
            </span>
          </div>
        </div>
      ) : !canReply ? (
        <div className="border-t border-slate-200/80 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-[#0e1525] sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <i className="bi bi-eye-fill shrink-0 text-[#005a92] dark:text-sky-400" />
            <span>
              Modo <strong>Somente Leitura</strong> (Filtro de acesso GIO — {access?.role_label}):
              você pode consultar todo o histórico deste atendimento sem enviar mensagens ou alterar
              setores.
            </span>
          </div>
        </div>
      ) : (
      <div className="border-t border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827] sm:p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {isEmpresa ? (
            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <i className="bi bi-lock-fill" />
              <span>
                Respondendo como <strong>{access?.empresa?.nome_empresa}</strong> · Atendimento em{' '}
                <strong>{sector.nome}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#005a92] dark:text-sky-300">
              <i className="bi bi-shield-check" />
              <span>Respondendo como Atendente ({conversation.current_sector.toUpperCase()})</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setHtmlMode((prev) => {
                  const next = !prev;
                  if (!next) setHtmlPreview(false);
                  return next;
                });
              }}
              title="Ativar ou desativar formatação HTML na mensagem"
              className={[
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold transition cursor-pointer',
                htmlMode
                  ? 'border-[#005a92] bg-[#005a92] text-white shadow-2xs hover:bg-[#075f9a] dark:border-sky-500 dark:bg-sky-600 dark:hover:bg-sky-500'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800',
              ].join(' ')}
            >
              <i className="bi bi-code-slash text-[11px]" />
              <span>{htmlMode ? 'HTML Ativo' : 'Formatar HTML'}</span>
            </button>

            {!isEmpresa && (
              <button
                type="button"
                onClick={onOpenScheduleVistoria}
                title="Enviar convocação estruturada de vistoria técnica ou reunião de obra"
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 font-bold text-orange-700 transition hover:bg-orange-100 dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70 cursor-pointer"
              >
                <i className="bi bi-calendar2-check-fill text-[11px]" />
                <span>Agendar Vistoria</span>
              </button>
            )}
          </div>
        </div>

        {htmlMode && (
          <div className="mb-2">
            <HtmlFormatToolbar
              value={content}
              onChange={(next) => {
                setContent(next);
                if (sendError) setSendError(null);
              }}
              textareaRef={composerTextareaRef}
              previewOpen={htmlPreview}
              onTogglePreview={() => setHtmlPreview((v) => !v)}
            />
          </div>
        )}

        {sendError && (
          <div
            role="alert"
            className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <div className="flex items-center gap-2">
              <i className="bi bi-exclamation-octagon-fill shrink-0" />
              <span>{sendError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSendError(null)}
              aria-label="Fechar aviso"
              className="shrink-0 text-red-500 hover:text-red-700 dark:text-red-400 cursor-pointer"
            >
              <i className="bi bi-x-lg text-[10px]" />
            </button>
          </div>
        )}

        {selectedFile && (
          <div className="mb-2 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
            <div className="flex items-center gap-2 truncate">
              <i className="bi bi-paperclip" />
              <span className="truncate font-bold">{selectedFile.name}</span>
              <span className="font-mono text-[10px] opacity-75">
                ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="text-sky-600 hover:text-red-500 dark:text-sky-300 cursor-pointer"
            >
              <i className="bi bi-x-circle-fill" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className={`flex gap-2 ${htmlMode ? 'items-end' : 'items-center'}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Anexar Documento ou Foto (PDF, DOCX, XLSX, PNG)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <i className="bi bi-paperclip text-base" />
          </button>

          {htmlMode ? (
            htmlPreview ? (
              <div className="min-h-[84px] max-h-44 min-w-0 flex-1 overflow-y-auto rounded-xl border border-sky-200 bg-sky-50/40 px-3.5 py-2.5 text-sm text-slate-900 dark:border-sky-800/70 dark:bg-[#1a2234] dark:text-slate-100">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#005a92] dark:text-sky-400">
                  Pré-visualização HTML
                </span>
                {content.trim() ? (
                  <div
                    className="chat-html text-xs leading-relaxed sm:text-[13.5px]"
                    dangerouslySetInnerHTML={{ __html: sanitizeChatHtml(content) }}
                  />
                ) : (
                  <p className="text-xs italic text-slate-400">
                    Digite ou selecione uma formatação HTML para visualizar aqui…
                  </p>
                )}
              </div>
            ) : (
              <textarea
                ref={composerTextareaRef}
                rows={3}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (sendError) setSendError(null);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={
                  isEmpresa
                    ? `Escreva em HTML para ${sector.nome} (ex: <b>Medição 04</b>, <ul><li>Item</li></ul>) · Ctrl+Enter envia`
                    : `Responder em HTML como Atendente (${conversation.current_sector.toUpperCase()}) · Ctrl+Enter envia`
                }
                className="min-h-[84px] min-w-0 flex-1 resize-y rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 placeholder-slate-400 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-[#1a2234] dark:focus:text-slate-100 sm:px-3.5"
              />
            )
          ) : (
            <input
              type="text"
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (sendError) setSendError(null);
              }}
              placeholder={
                isEmpresa
                  ? `Escreva sua mensagem para ${sector.nome}…`
                  : `Responder à empresa como Atendente (${conversation.current_sector.toUpperCase()})…`
              }
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200/80 bg-slate-50 px-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-[#1a2234] dark:focus:text-slate-100 sm:px-4"
            />
          )}

          <button
            type="submit"
            disabled={sending || (!content.trim() && !selectedFile)}
            className={[
              'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm cursor-pointer',
              isEmpresa
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-[#005a92] hover:bg-[#075f9a]',
            ].join(' ')}
          >
            <i className={`bi ${sending ? 'bi-arrow-repeat animate-spin' : 'bi-send-fill'} text-xs`} />
            <span className="hidden sm:inline">{sending ? 'Enviando' : 'Enviar'}</span>
          </button>
        </form>
        {htmlMode && (
          <p className="mt-1.5 text-[10.5px] text-slate-400 dark:text-slate-500">
            Tags suportadas: <code className="font-mono">&lt;b&gt;</code>,{' '}
            <code className="font-mono">&lt;i&gt;</code>,{' '}
            <code className="font-mono">&lt;u&gt;</code>,{' '}
            <code className="font-mono">&lt;s&gt;</code>,{' '}
            <code className="font-mono">&lt;h4&gt;</code>,{' '}
            <code className="font-mono">&lt;ul&gt;/&lt;ol&gt;</code>,{' '}
            <code className="font-mono">&lt;blockquote&gt;</code>,{' '}
            <code className="font-mono">&lt;mark&gt;</code>,{' '}
            <code className="font-mono">&lt;code&gt;</code>,{' '}
            <code className="font-mono">&lt;a href&gt;</code> e{' '}
            <code className="font-mono">&lt;br&gt;</code> · Atalho: <kbd>Ctrl+Enter</kbd> envia.
          </p>
        )}
      </div>
      )}
    </section>
  );
};
