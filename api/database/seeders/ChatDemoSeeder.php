<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Database\Seeder;

class ChatDemoSeeder extends Seeder
{
    public function run(): void
    {
        // Caso já existam conversas, limpa para estado de demonstração
        Message::truncate();
        Conversation::truncate();

        // 1. Caso Ativo: Construtora Carioca (Triada pela SUBFISCO e encaminhada para Finanças)
        $conv1 = Conversation::create([
            'type' => 'direta',
            'title' => 'Construtora Carioca de Obras Públicas S.A.',
            'subtitle' => 'Eng. Roberto Paes • Medição da Rodovia RJ-104',
            'description' => 'CNPJ: 33.456.789/0001-12 | Contrato SEIOP nº 018/2026 | SEI-120001/008892/2026',
            'protocol' => 'EMP-2026-10492',
            'current_sector' => 'financas',
            'status' => 'encaminhado',
            'processo_sei' => 'SEI-120001/008892/2026',
            'forwarding_history' => [
                [
                    'id' => 'enc-1',
                    'from_sector' => 'SUBFISCO',
                    'to_sector' => 'financas',
                    'date_time' => date('d/m/Y 10:15'),
                    'attendant_name' => 'Atendente SUBFISCO',
                    'reason' => 'Fiscalização de campo aprovou o boletim da 4ª medição. Demanda encaminhada à SUBFIN para conferência de saldo de empenho e liberação no SIAFE.',
                ]
            ],
        ]);

        // Mensagens do Caso 1
        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 0,
            'author_name' => 'GIO - Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => "🏛️ Protocolo #EMP-2026-10492 gerado.\nO primeiro contato da empresa Construtora Carioca de Obras Públicas S.A. foi recebido pela SUBFISCO. A equipe realizará a triagem inicial e prestará as orientações técnicas ou encaminhará ao setor competente.",
            'created_at' => now()->subMinutes(50),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 999,
            'author_name' => 'Eng. Roberto Paes (Construtora Carioca)',
            'author_role' => 'Empresa Contratada',
            'content' => 'Prezada equipe de fiscalização SUBFISCO, protocolamos na última sexta-feira o Boletim de Medição nº 04 dos serviços de drenagem profunda da RJ-104. Solicitamos a verificação da aprovação técnica para envio ao faturamento.',
            'created_at' => now()->subMinutes(45),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 1,
            'author_name' => 'Atendente (SUBFISCO)',
            'author_role' => 'SUBFISCO',
            'content' => 'Bom dia, Engenheiro Roberto. O fiscal do contrato realizou a vistoria in loco e atestou a conformidade dos serviços executados no trecho do km 12 ao 18. Estamos encaminhando formalmente o processo para o Setor de Finanças (SUBFIN) para prosseguimento da liquidação orçamentária.',
            'created_at' => now()->subMinutes(30),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 0,
            'author_name' => 'Sistema GIO',
            'author_role' => 'Auditoria SEIOP',
            'content' => "🔄 Atendimento transferido pela SUBFISCO para Setor de Finanças.\nMotivo: \"Fiscalização de campo aprovou o boletim da 4ª medição. Demanda encaminhada à SUBFIN para conferência de saldo de empenho e liberação no SIAFE.\"",
            'created_at' => now()->subMinutes(25),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 1,
            'author_name' => 'Atendente (FINANCAS)',
            'author_role' => 'SUBFIN / GioFin',
            'content' => 'Atendimento recebido pelo Setor de Finanças. Informamos que a Nota de Empenho nº 2026NE00412 possui saldo suficiente. O processo encontra-se na fase de liquidação orçamentária com previsão de emissão da ordem de pagamento em até 48 horas úteis.',
            'created_at' => now()->subMinutes(10),
        ]);

        // 2. Caso em Atendimento Direto na SUBFISCO: Delta Engenharia
        $conv2 = Conversation::create([
            'type' => 'direta',
            'title' => 'Delta Engenharia & Infraestrutura Ltda.',
            'subtitle' => 'Dra. Camila Andrade • Agendamento de Vistoria Técnica',
            'description' => 'CNPJ: 12.345.678/0001-90 | Contrato SEIOP nº 042/2026 | SEI-120001/004523/2026',
            'protocol' => 'EMP-2026-10518',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'processo_sei' => 'SEI-120001/004523/2026',
            'forwarding_history' => [],
        ]);

        Message::create([
            'conversation_id' => $conv2->id,
            'user_id' => 0,
            'author_name' => 'GIO - Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => "🏛️ Protocolo #EMP-2026-10518 gerado.\nO primeiro contato da empresa Delta Engenharia & Infraestrutura Ltda. foi recebido pela SUBFISCO. A equipe realizará a triagem inicial e prestará as orientações técnicas ou encaminhará ao setor competente.",
            'created_at' => now()->subMinutes(20),
        ]);

        Message::create([
            'conversation_id' => $conv2->id,
            'user_id' => 999,
            'author_name' => 'Dra. Camila Andrade (Delta Engenharia)',
            'author_role' => 'Empresa Contratada',
            'content' => 'Prezada SUBFISCO, solicitamos o agendamento de vistoria técnica conjunta na fundação do Hospital Regional para a próxima quinta-feira às 10h, para fins de liberação da concretagem da laje do 2º pavimento.',
            'created_at' => now()->subMinutes(15),
        ]);

        Message::create([
            'conversation_id' => $conv2->id,
            'user_id' => 1,
            'author_name' => 'Atendente (SUBFISCO)',
            'author_role' => 'SUBFISCO',
            'content' => 'Olá, Dra. Camila. Solicitação recebida na SUBFISCO. Notificamos o fiscal responsável pela regional metropolitana e confirmamos a vistoria para quinta-feira às 10h. Favor disponibilizar no canteiro os laudos do ensaio de rompimento de corpos de prova.',
            'created_at' => now()->subMinutes(5),
        ]);
    }
}
