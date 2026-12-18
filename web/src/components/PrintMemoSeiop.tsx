import React from 'react';
import { getConclusionStatusStyle } from '@/constants/conclusionStatuses';
import type { ChatMessage, Conversation } from '@/types';
import { splitSeiAndContract } from '@/utils/contractRef';
import { containsHtmlMarkup, sanitizeChatHtml } from '@/utils/safeHtml';

interface PrintMemoSeiopProps {
  conversation: Conversation | null;
  messages: ChatMessage[];
}

export const PrintMemoSeiop: React.FC<PrintMemoSeiopProps> = ({ conversation, messages }) => {
  if (!conversation) return null;

  const issuedAt = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="area-impressao hidden bg-white p-8 text-black">
      <div className="mb-6 flex items-center justify-between border-b-2 border-black pb-4">
        <div className="flex items-center gap-4">
          <img src="/assets/govlogo.png" alt="Governo RJ" className="h-14 w-auto" />
          <div>
            <h1 className="text-sm font-bold uppercase">Governo do Estado do Rio de Janeiro</h1>
            <h2 className="text-xs font-semibold uppercase">
              Secretaria de Estado de Infraestrutura e Obras Públicas — SEIOP
            </h2>
            <p className="text-[11px] uppercase text-slate-700">
              Subsecretaria de Fiscalização — SUBFISCO · GIO Empresas
            </p>
          </div>
        </div>
        <div className="text-right text-xs">
          <p className="text-sm font-bold">MEMORANDO DE ATENDIMENTO</p>
          <p className="font-mono">Protocolo: {conversation.protocol}</p>
          <p>Emitido em: {issuedAt}</p>
        </div>
      </div>

      <div className="mb-6 space-y-1 rounded border border-black/40 bg-slate-50 p-4 text-xs">
        <p>
          <strong>Empresa Contratada:</strong> {conversation.title}
        </p>
        {conversation.cnpj && (
          <p>
            <strong>CNPJ:</strong> {conversation.cnpj}
          </p>
        )}
        <p>
          <strong>Setor Atual Responsável:</strong> {conversation.current_sector.toUpperCase()}
        </p>
        {(() => {
          const { sei, contrato } = splitSeiAndContract(conversation.processo_sei);
          return (
            <>
              <p>
                <strong>Número do Contrato:</strong> {contrato || 'Não informado'}
              </p>
              <p>
                <strong>Processo SEI:</strong> {sei || 'Não informado'}
              </p>
            </>
          );
        })()}
        <p>
          <strong>Representante / Assunto:</strong> {conversation.subtitle || 'Não informado'}
        </p>
        {conversation.status === 'concluido' && (
          <p>
            <strong>Status de Conclusão:</strong>{' '}
            {getConclusionStatusStyle(conversation.conclusion_status).label}
          </p>
        )}
      </div>

      <div className="mb-6">
        <h3 className="mb-2 border-b border-black/30 pb-1 text-xs font-bold uppercase">
          Trilha de Encaminhamentos e Auditoria SEIOP
        </h3>
        <table className="w-full border-collapse border border-black/30 text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="border border-black/30 p-1.5 text-left">Data/Hora</th>
              <th className="border border-black/30 p-1.5 text-left">Origem</th>
              <th className="border border-black/30 p-1.5 text-left">Destino</th>
              <th className="border border-black/30 p-1.5 text-left">Responsável</th>
              <th className="border border-black/30 p-1.5 text-left">Despacho</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black/30 p-1.5">{conversation.created_at_formatted}</td>
              <td className="border border-black/30 p-1.5">Empresa</td>
              <td className="border border-black/30 p-1.5">SUBFISCO</td>
              <td className="border border-black/30 p-1.5">Recepção Central</td>
              <td className="border border-black/30 p-1.5">Abertura de atendimento no GIO Empresas</td>
            </tr>
            {conversation.forwarding_history.map((enc, idx) => (
              <tr key={enc.id ?? idx}>
                <td className="border border-black/30 p-1.5">{enc.date_time}</td>
                <td className="border border-black/30 p-1.5">{enc.from_sector}</td>
                <td className="border border-black/30 p-1.5">{enc.to_sector.toUpperCase()}</td>
                <td className="border border-black/30 p-1.5">{enc.attendant_name}</td>
                <td className="border border-black/30 p-1.5">
                  {enc.reason || 'Encaminhamento registrado'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mb-8">
        <h3 className="mb-2 border-b border-black/30 pb-1 text-xs font-bold uppercase">
          Histórico do Diálogo
        </h3>
        <div className="space-y-2 text-xs">
          {messages.map((msg) => (
            <div key={msg.id} className="rounded border border-slate-200 p-2">
              <div className="mb-0.5 flex justify-between text-[11px] font-bold">
                <span>
                  {msg.author_name} {msg.author_role ? `(${msg.author_role})` : ''}
                </span>
                <span className="font-mono text-slate-500">{msg.date_time}</span>
              </div>
              {containsHtmlMarkup(msg.content) ? (
                <div
                  className="chat-html"
                  dangerouslySetInnerHTML={{ __html: sanitizeChatHtml(msg.content) }}
                />
              ) : (
                <p className="whitespace-pre-wrap">{msg.content}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-12 pt-10 text-center text-xs">
        <div>
          <div className="border-t border-black pt-1 font-bold">Fiscal Responsável / SUBFISCO</div>
          <p className="text-[10px] text-slate-500">SEIOP · Governo do Estado do Rio de Janeiro</p>
        </div>
        <div>
          <div className="border-t border-black pt-1 font-bold">
            Representante Legal / Responsável Técnico
          </div>
          <p className="text-[10px] text-slate-500">{conversation.title}</p>
        </div>
      </div>
    </div>
  );
};
