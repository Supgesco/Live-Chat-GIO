<?php

namespace Database\Seeders;

use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        Message::truncate();
        Conversation::truncate();

        // 1. Empresa real do GIO (id_empresa = 75, obra = 375): Triada pela SUBFISCO e encaminhada a Finanças
        $conv1 = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Eng. Residente • Medição de Contenção de Encosta — Nilópolis',
            'description' => 'CNPJ: 19.304.206/0001-33 | SEI/Contrato: SEI-330001/001275/2024 (012/2025) | Município: Nilópolis',
            'obra_id' => 375,
            'gio_empresa_id' => 75,
            'cnpj' => '19.304.206/0001-33',
            'municipio' => 'Nilópolis',
            'protocol' => 'EMP-2026-10492',
            'current_sector' => 'financas',
            'status' => 'encaminhado',
            'processo_sei' => 'SEI-330001/001275/2024',
            'forwarding_history' => [
                [
                    'id' => 'enc-1',
                    'from_sector' => 'SUBFISCO',
                    'to_sector' => 'financas',
                    'date_time' => date('d/m/Y 10:15'),
                    'attendant_name' => 'Atendente SUBFISCO',
                    'reason' => 'Fiscalização de campo aprovou o boletim da medição de contenção de encosta em Nilópolis. Encaminhado à SUBFIN para conferência de empenho e liquidação no SIAFE.',
                ],
            ],
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas — Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => "Protocolo #EMP-2026-10492 gerado.\nO primeiro contato da empresa MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA foi recebido pela SUBFISCO.",
            'created_at' => now()->subMinutes(50),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 999,
            'author_name' => 'Eng. Residente (MARENGE ENGENHARIA)',
            'author_role' => 'Empresa Contratada',
            'content' => 'Prezada fiscalização SUBFISCO, protocolamos o boletim de medição do Contrato 012/2025 (Contenção de Encosta em Nilópolis). Solicitamos a verificação do ateste técnico para encaminhamento ao pagamento.',
            'created_at' => now()->subMinutes(45),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 1,
            'author_name' => 'Atendente (SUBFISCO)',
            'author_role' => 'SUBFISCO',
            'content' => 'Bom dia. A fiscalização conferiu o relatório fotográfico e atestou a conformidade dos serviços executados em Nilópolis. Estamos transferindo o atendimento para o Setor de Finanças (SUBFIN) para liquidação no SIAFE.',
            'created_at' => now()->subMinutes(30),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas',
            'author_role' => 'Auditoria SEIOP',
            'content' => "Atendimento transferido pela SUBFISCO para Setor de Finanças.\nMotivo: \"Fiscalização de campo aprovou o boletim da medição de contenção de encosta em Nilópolis. Encaminhado à SUBFIN para conferência de empenho e liquidação no SIAFE.\"",
            'created_at' => now()->subMinutes(25),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 1,
            'author_name' => 'Atendente (FINANCAS)',
            'author_role' => 'SUBFIN / GioFin',
            'content' => 'Atendimento recebido pelo Setor de Finanças. O processo SEI-330001/001275/2024 possui saldo de empenho regular e segue para liquidação orçamentária no SIAFE.',
            'created_at' => now()->subMinutes(10),
        ]);

        // 2. Empresa real do GIO (id_empresa = 52, obra = 372): Em triagem direta na SUBFISCO
        $conv2 = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Coordenação de Obras • Agendamento de Vistoria — Natividade',
            'description' => 'CNPJ: 03.647.469/0001-05 | SEI/Contrato: SEI-330001/001238/2025 (005/2026) | Município: Natividade',
            'obra_id' => 372,
            'gio_empresa_id' => 52,
            'cnpj' => '03.647.469/0001-05',
            'municipio' => 'Natividade',
            'protocol' => 'EMP-2026-10518',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'processo_sei' => 'SEI-330001/001238/2025',
            'forwarding_history' => [],
        ]);

        Message::create([
            'conversation_id' => $conv2->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas — Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => "Protocolo #EMP-2026-10518 gerado.\nO primeiro contato da empresa ENEX CONSTRUÇÕES LTDA foi recebido pela SUBFISCO.",
            'created_at' => now()->subMinutes(20),
        ]);

        Message::create([
            'conversation_id' => $conv2->id,
            'user_id' => 999,
            'author_name' => 'Coordenação de Obras (ENEX CONSTRUÇÕES)',
            'author_role' => 'Empresa Contratada',
            'content' => 'Prezada SUBFISCO, solicitamos o agendamento de vistoria técnica para a reconstrução da Escola Creche Municipal Seis de Setembro em Natividade (Contrato 005/2026).',
            'created_at' => now()->subMinutes(15),
        ]);

        Message::create([
            'conversation_id' => $conv2->id,
            'user_id' => 1,
            'author_name' => 'Atendente (SUBFISCO)',
            'author_role' => 'SUBFISCO',
            'content' => 'Solicitação recebida na SUBFISCO. Confirmamos o encaminhamento do pedido ao fiscal da regional Noroeste Fluminense para vistoria técnica em Natividade.',
            'created_at' => now()->subMinutes(5),
        ]);
    }
}
