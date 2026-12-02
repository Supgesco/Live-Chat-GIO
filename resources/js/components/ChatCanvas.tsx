import React, { useEffect, useRef, useState } from 'react';
import { buildAttachmentUrl, extractApiError } from '@/api/chatApi';
import { getSectorStyle } from '@/constants/sectors';
import type { ChatMessage, Conversation, GioAccessContext } from '@/types';

interface ChatCanvasProps {
  access: GioAccessContext | null;
  isConcludedView?: boolean;
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  sending: boolean;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onOpenForward: (defaultSector?: 'financas' | 'projetos', defaultReason?: string) => void;
  onOpenClose: () => void;
  onOpenClearConversation: () => void;
  onOpenScheduleVistoria: () => void;
  onOpenNewCompany: () => void;
  onSendMessage: (content: string, asCompany: boolean, file: File | null) => Promise<void>;
  onUpdateMessage: (messageId: number, content: string) => Promise<void>;
  onDeleteMessage: (messageId: number) => Promise<void>;
}

const MESSAGE_EDIT_WINDOW_SEC = 30;

export const ChatCanvas: React.FC<ChatCanvasProps> = ({
  access,
  isConcludedView = false,
  conversation,
  messages,
  loadingMessages,
  sending,
  drawerOpen,
  onToggleDrawer,
  onOpenForward,
  onOpenClose,
  onOpenClearConversation,
  onOpenScheduleVistoria,
  onOpenNewCompany,
  onSendMessage,
  onUpdateMessage,
  onDeleteMessage,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const canForward = access?.permissions.can_forward_sector ?? false;
  const canClose = access?.permissions.can_close_ticket ?? false;
  const canClearConversation = access?.permissions.can_clear_conversation ?? false;
  const canOpenChat = access?.permissions.can_open_chat ?? false;
  const canReply = access?.permissions.can_reply ?? false;

  const [content, setContent] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<number | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const getRemainingEditSeconds = (msg: ChatMessage): number => {
    const createdMs = new Date(msg.created_at).getTime();
    if (Number.isNaN(createdMs)) return 0;
    const elapsed = Math.floor((nowMs - createdMs) / 1000);
    return Math.max(0, MESSAGE_EDIT_WINDOW_SEC - Math.max(0, elapsed));
  };

  const hasWindowedMessage = messages.some((msg) => {
    if (msg.user_id === 0) return false;
    const isAttendantMsg = msg.user_id === 1;
    const isMine = isEmpresa ? !isAttendantMsg : isAttendantMsg;
    return isMine && getRemainingEditSeconds(msg) > 0;
  });

  useEffect(() => {
    setNowMs(Date.now());
  }, [messages.length, conversation?.id]);

  useEffect(() => {
    if (!hasWindowedMessage) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasWindowedMessage]);

  useEffect(() => {
    setSendError(null);
    setEditingMsgId(null);
    setEditError(null);
    setConfirmDeleteMsgId(null);
  }, [conversation?.id]);

  const handleSaveEdit = async (msgId: number) => {
    const trimmed = editingText.trim();
    if (!trimmed || editSaving) return;
    setEditSaving(true);
    setEditError(null);
    try {
      await onUpdateMessage(msgId, trimmed);
      setEditingMsgId(null);
      setEditingText('');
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
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setSendError(extractApiError(err, 'Não foi possível enviar a mensagem.'));
    }
  };

  if (!conversation) {
    if (isConcludedView) {
      return (
        <section className="flex flex-1 flex-col items-center justify-center bg-white p-8 text-center dark:bg-[#111827]">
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
          </div>
        </section>
      );
    }

    return (
      <section className="flex flex-1 flex-col items-center justify-center bg-white p-8 text-center dark:bg-[#111827]">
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
              {isEmpresa ? 'Iniciar Novo Atendimento SUBFISCO' : 'Empresa Iniciar Contato Online'}
            </button>
          )}
        </div>
      </section>
    );
  }

  const sector = getSectorStyle(conversation.current_sector);
  const isClosed = conversation.status === 'concluido';

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#111827]">
      {/* Cabeçalho da Conversa Ativa */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              {conversation.title}
            </h2>
            {conversation.protocol && (
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {conversation.protocol}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${sector.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${sector.dotColor}`} />
              {sector.nome}
            </span>
            {isClosed && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <i className="bi bi-check-circle-fill" />
                Concluído
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {conversation.subtitle}
            {conversation.processo_sei ? ` · ${conversation.processo_sei}` : ''}
          </p>
        </div>

        {/* Botões de Ação (restritos ao perfil autenticado) */}
        <div className="flex shrink-0 items-center gap-2">
          {canForward && !isClosed && (
            <button
              type="button"
              onClick={() => onOpenForward()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 cursor-pointer"
              title="Encaminhar atendimento para outro setor SEIOP"
            >
              <i className="bi bi-arrow-left-right" />
              <span className="hidden md:inline">Encaminhar Setor</span>
            </button>
          )}

          {canClose && !isClosed && (
            <button
              type="button"
              onClick={onOpenClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              title="Concluir atendimento"
            >
              <i className="bi bi-check2-circle text-emerald-600 dark:text-emerald-400" />
              <span className="hidden lg:inline">Concluir</span>
            </button>
          )}

          {canClearConversation && (
            <button
              type="button"
              onClick={onOpenClearConversation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-400 dark:hover:bg-amber-950/40 cursor-pointer"
              title="Limpar mensagens desta conversa mantendo o protocolo (SUBFISCO / Administrador)"
            >
              <i className="bi bi-eraser" />
              <span className="hidden lg:inline">Limpar Conversa</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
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

      {/* Feed de Mensagens */}
      <div
        key={conversation.id}
        className="animate-troca-setor flex-1 space-y-4 overflow-y-auto bg-slate-50/50 px-5 py-5 dark:bg-[#0a0f1d]/75"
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
              O histórico desta conversa está limpo. Envie uma nova mensagem abaixo para continuar o
              atendimento.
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
            const remainingSec = isMine && !isClosed && canReply ? getRemainingEditSeconds(msg) : 0;
            const canMutateThisMsg = remainingSec > 0;
            const isEditingThis = editingMsgId === msg.id && canMutateThisMsg;
            const isConfirmingDelete = confirmDeleteMsgId === msg.id && canMutateThisMsg;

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

                  {canMutateThisMsg && !isEditingThis && !isConfirmingDelete && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-2xs dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-300">
                      <span className="font-mono text-[9.5px] text-amber-600 dark:text-amber-400">
                        {remainingSec}s
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(msg.id);
                          setEditingText(msg.content);
                          setEditError(null);
                          setConfirmDeleteMsgId(null);
                        }}
                        title="Editar mensagem (disponível por 30s)"
                        className="inline-flex items-center gap-0.5 rounded px-1 text-[#005a92] transition hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/50 cursor-pointer"
                      >
                        <i className="bi bi-pencil-square" />
                        <span>Editar</span>
                      </button>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteMsgId(msg.id);
                          setEditingMsgId(null);
                        }}
                        title="Excluir mensagem (disponível por 30s)"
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
                        onClick={() => setConfirmDeleteMsgId(null)}
                        className="rounded px-1 text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
                      >
                        Não
                      </button>
                    </span>
                  )}
                </div>

                <div
                  className={[
                    'max-w-[85%] rounded-2xl px-4 py-2.5 shadow-2xs sm:max-w-[70%]',
                    isMine
                      ? isEmpresa
                        ? 'rounded-br-sm bg-emerald-600 text-white dark:bg-emerald-700'
                        : 'rounded-br-sm bg-[#005a92] text-white dark:bg-[#084b7a]'
                      : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-800 dark:border-slate-700/80 dark:bg-[#1a2234] dark:text-slate-100',
                  ].join(' ')}
                >
                  {isEditingThis ? (
                    <div className="min-w-[240px] space-y-2 sm:min-w-[320px]">
                      <textarea
                        rows={2}
                        value={editingText}
                        onChange={(e) => {
                          setEditingText(e.target.value);
                          if (editError) setEditError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setEditingMsgId(null);
                            setEditError(null);
                          }
                        }}
                        className="w-full resize-none rounded-xl border border-white/30 bg-white p-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                      />
                      {editError && (
                        <p className="rounded-lg bg-red-600/90 px-2 py-1 text-[10.5px] font-semibold text-white">
                          {editError}
                        </p>
                      )}
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <span className="font-mono text-white/85">Tempo restante: {remainingSec}s</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(null);
                              setEditError(null);
                            }}
                            className="rounded-lg bg-white/15 px-2.5 py-1 font-semibold text-white transition hover:bg-white/25 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={editSaving || !editingText.trim()}
                            onClick={() => void handleSaveEdit(msg.id)}
                            className="rounded-lg bg-white px-2.5 py-1 font-bold text-slate-900 shadow-2xs transition hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                          >
                            {editSaving ? 'Salvando…' : 'Salvar'}
                          </button>
                        </div>
                      </div>
                    </div>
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

      {/* Composer de Mensagem (ou banner de Atendimento Concluído / Somente Leitura) */}
      {isClosed ? (
        <div className="border-t border-emerald-200/70 bg-emerald-50/70 px-5 py-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <i className="bi bi-check-circle-fill text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong>Atendimento concluído</strong> — conversa arquivada em modo de visualização
              (consulte o histórico, anexos ou utilize <em>Imprimir SEIOP</em>).
            </span>
          </div>
        </div>
      ) : !canReply ? (
        <div className="border-t border-slate-200/80 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-[#0e1525]">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <i className="bi bi-eye-fill text-[#005a92] dark:text-sky-400" />
            <span>
              Modo <strong>Somente Leitura</strong> (Filtro de acesso GIO — {access?.role_label}):
              você pode consultar todo o histórico deste atendimento sem enviar mensagens ou alterar
              setores.
            </span>
          </div>
        </div>
      ) : (
      <div className="border-t border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111827]">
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

          {!isEmpresa && (
            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={onOpenScheduleVistoria}
                title="Enviar convocação estruturada de vistoria técnica ou reunião de obra"
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 font-bold text-orange-700 transition hover:bg-orange-100 dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70 cursor-pointer"
              >
                <i className="bi bi-calendar2-check-fill text-[11px]" />
                <span>Agendar Vistoria</span>
              </button>
            </div>
          )}
        </div>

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

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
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
            className="h-10 flex-1 rounded-xl border border-slate-200/80 bg-slate-50 px-4 text-xs text-slate-900 placeholder-slate-400 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-[#1a2234] dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-[#1a2234] dark:focus:text-slate-100 sm:text-sm"
          />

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
      </div>
      )}
    </section>
  );
};
