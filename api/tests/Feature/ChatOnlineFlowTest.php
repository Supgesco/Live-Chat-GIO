<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Mail\CompanyFirstAccessTokenMail;
use App\Mail\CompanyPasswordResetTokenMail;
use App\Mail\CompanyWelcomeMail;
use App\Models\CompanyAccount;
use App\Models\Conversation;
use App\Models\EmailQueueItem;
use App\Models\Message;
use App\Models\MessageAttachment;
use App\Services\GioIntegrationService;
use App\Services\ZimbraSoapMailer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

class ChatOnlineFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Por padrão nos testes de fluxo, ativa a simulação controlada de perfis do GIO
        config()->set('services.gio.access_simulation', true);
    }

    public function test_spa_react_gio_empresas_renderiza_com_sucesso(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
        $response->assertSee('GIO Empresas | Portal de Atendimento — SEIOP', false);
        $response->assertSee('<div id="root"', false);
    }

    public function test_bloqueia_acesso_sem_sessao_gio_quando_simulacao_desligada(): void
    {
        config()->set('services.gio.access_simulation', false);

        $res = $this->getJson('/api/v1/chat/bootstrap');
        $res->assertStatus(401);
        $res->assertJsonStructure(['message', 'login_url']);

        $this->getJson('/api/v1/chat/conversations')->assertStatus(401);
        $this->getJson('/api/v1/gio/companies')->assertStatus(401);
        $this->getJson('/api/v1/gio/projects')->assertStatus(401);
        $this->postJson('/api/v1/chat/company-intake', ['message' => 'Teste'])->assertStatus(401);
        $this->get('/atendimento/anexo/1')->assertStatus(401);
    }

    public function test_api_bootstrap_retorna_estrutura_ecossistema_acesso_e_setores_gio(): void
    {
        $response = $this->withHeaders([
            'X-GIO-Sim-Profile' => 'subfisco',
        ])->getJson('/api/v1/chat/bootstrap');

        $response->assertStatus(200);
        $response->assertJsonPath('access.profile', 'subfisco');
        $response->assertJsonPath('access.allowed_sectors', ['subfisco']);
        $response->assertJsonPath('access.permissions.can_view_all_conversations', false);
        $response->assertJsonPath('access.permissions.can_view_forwarded_history', true);
        $response->assertJsonStructure([
            'access' => ['authenticated', 'source', 'profile', 'role_label', 'permissions'],
            'conversations',
            'counts' => ['todos', 'subfisco', 'financas', 'projetos', 'juridico', 'protocolo', 'concluidos', 'aguardando', 'nao_lidas', 'lixeira', 'encaminhados_historico'],
            'sectors' => ['subfisco', 'financas', 'projetos', 'juridico', 'protocolo'],
            'gio' => ['database', 'api', 'stats', 'is_integrated'],
            'ecosystem_apps' => [
                '*' => ['slug', 'sigla', 'nome', 'url', 'atual'],
            ],
        ]);
    }

    public function test_empresa_do_gio_entra_em_contato_e_vai_para_triagem_subfisco(): void
    {
        $payload = [
            'gio_empresa_id' => 75,
            'obra_id' => 375,
            'company_name' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'cnpj' => '19304206000133',
            'processo_sei' => 'SEI-330001/001275/2024',
            'municipio' => 'Nilópolis',
            'contact_person' => 'Engenheiro Responsável',
            'subject' => 'Dúvida sobre Medição / Pagamento',
            'message' => 'Solicito confirmação do ateste da medição da obra de contenção de encosta.',
        ];

        $response = $this->withHeaders([
            'X-GIO-Sim-Profile' => 'subfisco',
        ])->postJson('/api/v1/chat/company-intake', $payload);

        $response->assertStatus(201);
        $response->assertJsonPath('conversation.title', 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA');
        $response->assertJsonPath('conversation.gio_empresa_id', 75);
        $response->assertJsonPath('conversation.obra_id', 375);
        $response->assertJsonPath('conversation.cnpj', '19.304.206/0001-33');
        $response->assertJsonPath('conversation.current_sector', 'subfisco');
        $response->assertJsonPath('conversation.status', 'triagem_subfisco');
        $response->assertJsonPath('conversation.subtitle', 'Dúvida sobre Medição / Pagamento');

        $conversation = Conversation::first();
        $this->assertNotNull($conversation);
        $this->assertStringStartsWith('EMP-', (string) $conversation->protocol);

        $messages = Message::where('conversation_id', $conversation->id)->oldest()->get();
        $this->assertCount(2, $messages);
        $this->assertEquals('GIO Empresas — Sistema de Atendimento', $messages[0]->author_name);
        $this->assertEquals(1, (int) $messages[1]->user_id);
        $this->assertEquals('Atendente (SUBFISCO)', $messages[1]->author_name);
        $this->assertEquals('Solicito confirmação do ateste da medição da obra de contenção de encosta.', $messages[1]->content);

        // Quando SUBFISCO/Admin inicia contato com a empresa, chega como não lida para a empresa
        $this->withHeaders([
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ])->getJson('/api/v1/chat/conversations?status=nao_lidas')
            ->assertStatus(200)
            ->assertJsonCount(1, 'conversations')
            ->assertJsonPath('counts.nao_lidas', 1);
    }

    public function test_atendente_responde_encaminha_para_financas_e_conclui_via_api(): void
    {
        $conv = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Coordenação • Vistoria',
            'gio_empresa_id' => 52,
            'obra_id' => 372,
            'cnpj' => '03.647.469/0001-05',
            'protocol' => 'EMP-2026-99999',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        // 1. Atendente SUBFISCO responde
        $msgRes = $this->withHeaders([
            'X-GIO-Sim-Profile' => 'subfisco',
        ])->postJson("/api/v1/chat/conversations/{$conv->id}/messages", [
            'content' => 'Recebemos o pedido de medição. Encaminhando ao setor competente.',
            'as_company' => false,
        ]);
        $msgRes->assertStatus(201);
        $msgRes->assertJsonPath('message.author_name', 'Atendente (SUBFISCO)');

        // 2. SUBFISCO encaminha para Finanças
        $fwdRes = $this->withHeaders([
            'X-GIO-Sim-Profile' => 'subfisco',
        ])->postJson("/api/v1/chat/conversations/{$conv->id}/forward", [
            'target_sector' => 'financas',
            'reason' => 'Necessária conferência de saldo de empenho e SIAFE.',
        ]);
        $fwdRes->assertStatus(200);
        $fwdRes->assertJsonPath('conversation.current_sector', 'financas');
        $fwdRes->assertJsonPath('conversation.status', 'encaminhado');

        $conv->refresh();
        $this->assertNotEmpty($conv->forwarding_history);
        $this->assertEquals('SUBFISCO', $conv->forwarding_history[0]['from_sector']);
        $this->assertEquals('financas', $conv->forwarding_history[0]['to_sector']);
        $this->assertEquals('Atendente SUBFISCO', $conv->forwarding_history[0]['attendant_name']);

        // 3. Setor de Finanças conclui atendimento
        $closeRes = $this->withHeaders([
            'X-GIO-Sim-Profile' => 'financas',
        ])->postJson("/api/v1/chat/conversations/{$conv->id}/close", [
            'resolution_notes' => 'Pagamento liquidado no SIAFE.',
        ]);
        $closeRes->assertStatus(200);
        $closeRes->assertJsonPath('conversation.status', 'concluido');
    }

    public function test_empresa_so_visualiza_seus_proprios_atendimentos_e_nao_acessa_outras_empresas(): void
    {
        $convMarenge = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Engenheiro • Medição',
            'gio_empresa_id' => 75,
            'obra_id' => 375,
            'cnpj' => '19.304.206/0001-33',
            'protocol' => 'EMP-2026-10001',
            'current_sector' => 'financas',
            'status' => 'encaminhado',
        ]);

        $convEnex = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Engenharia • Vistoria',
            'gio_empresa_id' => 52,
            'obra_id' => 372,
            'cnpj' => '03.647.469/0001-05',
            'protocol' => 'EMP-2026-10002',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        $msgEnex = Message::create([
            'conversation_id' => $convEnex->id,
            'user_id' => 999,
            'author_name' => 'ENEX CONSTRUÇÕES LTDA',
            'author_role' => 'Empresa Contratada',
            'content' => 'Planilha sigilosa da ENEX.',
        ]);

        $attEnex = MessageAttachment::create([
            'message_id' => $msgEnex->id,
            'file_name' => 'planilha_enex.pdf',
            'file_type' => 'pdf',
            'file_size' => '120 KB',
            'file_path' => 'chat_attachments/inexistente.pdf',
        ]);

        $headersMarenge = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        // 1. Bootstrap retorna APENAS o chat da MARENGE (jamais ENEX) e mascara estatísticas globais
        $boot = $this->withHeaders($headersMarenge)->getJson('/api/v1/chat/bootstrap');
        $boot->assertStatus(200);
        $boot->assertJsonPath('access.profile', 'empresa');
        $boot->assertJsonPath('access.empresa.id_empresa', 75);
        $boot->assertJsonPath('access.permissions.can_view_all_conversations', false);
        $boot->assertJsonPath('access.permissions.can_view_companies_directory', false);
        $boot->assertJsonPath('access.permissions.can_forward_sector', false);
        $boot->assertJsonPath('access.permissions.can_close_ticket', false);
        $boot->assertJsonPath('counts.todos', 1);
        $boot->assertJsonPath('gio.stats.total_empresas', 1);
        $boot->assertJsonCount(1, 'conversations');
        $boot->assertJsonPath('conversations.0.id', $convMarenge->id);

        // 2. Listagem direta também filtra apenas a empresa autenticada
        $list = $this->withHeaders($headersMarenge)->getJson('/api/v1/chat/conversations?setor=todos');
        $list->assertStatus(200);
        $list->assertJsonCount(1, 'conversations');
        $list->assertJsonPath('conversations.0.gio_empresa_id', 75);

        // 3. Pode ler seu próprio chat
        $this->withHeaders($headersMarenge)
            ->getJson("/api/v1/chat/conversations/{$convMarenge->id}")
            ->assertStatus(200);

        // 4. BLOQUEADO (403) ao tentar abrir, responder ou baixar anexo do chat da outra empresa (ENEX)
        $this->withHeaders($headersMarenge)
            ->getJson("/api/v1/chat/conversations/{$convEnex->id}")
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->postJson("/api/v1/chat/conversations/{$convEnex->id}/messages", ['content' => 'Tentativa indevida'])
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->get(route('chat.attachment.download', $attEnex->id))
            ->assertStatus(403);

        // 5. BLOQUEADO (403) em ações internas de servidor (encaminhar, concluir, limpar, diretório de empresas, obras de terceiros)
        $this->withHeaders($headersMarenge)
            ->postJson("/api/v1/chat/conversations/{$convMarenge->id}/forward", [
                'target_sector' => 'juridico',
                'reason' => 'Tentativa de empresa',
            ])
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->postJson("/api/v1/chat/conversations/{$convMarenge->id}/close", [
                'resolution_notes' => 'Tentativa de empresa',
            ])
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->postJson("/api/v1/chat/conversations/{$convMarenge->id}/clear", ['mode' => 'messages'])
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->postJson('/api/v1/chat/conversations/clear')
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->getJson('/api/v1/gio/companies')
            ->assertStatus(403);

        // Empresa também não acessa os catálogos gerais de obras/contratos (apenas suas obras no modal SUBFISCO)
        $this->withHeaders($headersMarenge)
            ->getJson('/api/v1/gio/projects')
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->getJson('/api/v1/gio/contracts?q=SEI')
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->getJson('/api/v1/gio/companies/52/projects')
            ->assertStatus(403);

        $this->withHeaders($headersMarenge)
            ->getJson('/api/v1/gio/companies/75/projects')
            ->assertStatus(200);

        // 6. Anti-fraude: mesmo tentando forjar gio_empresa_id=52 na abertura, servidor trava na empresa 75
        $intake = $this->withHeaders($headersMarenge)->postJson('/api/v1/chat/company-intake', [
            'gio_empresa_id' => 52,
            'company_name' => 'ENEX CONSTRUÇÕES LTDA',
            'cnpj' => '03647469000105',
            'subject' => 'Dúvida Geral',
            'message' => 'Abertura autenticada pela empresa MARENGE.',
        ]);
        $intake->assertStatus(201);
        $intake->assertJsonPath('conversation.gio_empresa_id', 75);
        $this->assertStringContainsString('MARENGE', (string) $intake->json('conversation.title'));

        // 7. Anti-fraude: mesmo enviando as_company=false, empresa NUNCA personifica Atendente
        $reply = $this->withHeaders($headersMarenge)->postJson("/api/v1/chat/conversations/{$convMarenge->id}/messages", [
            'content' => 'Enviando comprovante pela empresa.',
            'as_company' => false,
        ]);
        $reply->assertStatus(201);
        $reply->assertJsonPath('message.user_id', 999);
        $reply->assertJsonPath('message.author_role', 'Empresa Contratada');
    }

    public function test_perfil_setorial_financas_enxerga_apenas_fila_do_proprio_setor(): void
    {
        $convFinancas = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-20001',
            'current_sector' => 'financas',
            'status' => 'encaminhado',
        ]);

        $convSubfisco = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Triagem',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-20002',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        $headersFin = ['X-GIO-Sim-Profile' => 'financas'];

        // Só enxerga chamados em financas
        $boot = $this->withHeaders($headersFin)->getJson('/api/v1/chat/bootstrap');
        $boot->assertStatus(200);
        $boot->assertJsonPath('access.profile', 'setor');
        $boot->assertJsonPath('counts.todos', 1);
        $boot->assertJsonPath('counts.financas', 1);
        $boot->assertJsonPath('counts.subfisco', 0);
        $boot->assertJsonCount(1, 'conversations');
        $boot->assertJsonPath('conversations.0.id', $convFinancas->id);

        // Não pode abrir chat ainda na fila da SUBFISCO (403)
        $this->withHeaders($headersFin)
            ->getJson("/api/v1/chat/conversations/{$convSubfisco->id}")
            ->assertStatus(403);

        // Não pode abrir chat como empresa nem consultar diretório completo de empresas
        $this->withHeaders($headersFin)
            ->postJson('/api/v1/chat/company-intake', [
                'company_name' => 'Teste',
                'message' => 'Teste',
            ])
            ->assertStatus(403);

        $this->withHeaders($headersFin)
            ->getJson('/api/v1/gio/companies')
            ->assertStatus(403);

        // Setor não pode limpar conversa individual nem todos os atendimentos (exclusivo SUBFISCO e Admin)
        $this->withHeaders($headersFin)
            ->postJson("/api/v1/chat/conversations/{$convFinancas->id}/clear", ['mode' => 'messages'])
            ->assertStatus(403);

        $this->withHeaders($headersFin)
            ->postJson('/api/v1/chat/conversations/clear')
            ->assertStatus(403);

        // Pode responder no chat da própria fila como Atendente (FINANCAS)
        $msg = $this->withHeaders($headersFin)->postJson("/api/v1/chat/conversations/{$convFinancas->id}/messages", [
            'content' => 'Saldo empenhado conferido no SIAFE.',
        ]);
        $msg->assertStatus(201);
        $msg->assertJsonPath('message.author_name', 'Atendente (FINANCAS)');
    }

    public function test_limpar_conversa_e_exclusao_em_massa_estao_desativados_e_subfisco_acessa_gio(): void
    {
        // SUBFISCO acessa empresas e obras paginadas (suporta per_page=500 para exibir todo o catálogo no modal)
        $empRes = $this->withHeaders(['X-GIO-Sim-Profile' => 'subfisco'])->getJson('/api/v1/gio/companies?per_page=500');
        $empRes->assertStatus(200);
        $empRes->assertJsonStructure(['data', 'total', 'page', 'per_page', 'last_page', 'connected']);
        if ($empRes->json('connected') && $empRes->json('total') > 0) {
            $this->assertCount(min(500, (int) $empRes->json('total')), $empRes->json('data'));
        }

        $projRes = $this->withHeaders(['X-GIO-Sim-Profile' => 'subfisco'])->getJson('/api/v1/gio/projects');
        $projRes->assertStatus(200);
        $projRes->assertJsonStructure(['data', 'total', 'page', 'per_page', 'last_page', 'connected']);

        $conv1 = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-30001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        $msg1 = Message::create([
            'conversation_id' => $conv1->id,
            'user_id' => 999,
            'author_name' => 'MARENGE',
            'author_role' => 'Empresa Contratada',
            'content' => 'Mensagem 1 da MARENGE',
        ]);
        MessageAttachment::create([
            'message_id' => $msg1->id,
            'file_name' => 'anexo.pdf',
            'file_type' => 'pdf',
            'file_size' => '10 KB',
            'file_path' => 'chat_attachments/anexo.pdf',
        ]);

        // 1. Limpar conversa individual está desativado (403) para SUBFISCO e Admin, preservando mensagens e anexos
        $this->withHeaders(['X-GIO-Sim-Profile' => 'subfisco'])
            ->postJson("/api/v1/chat/conversations/{$conv1->id}/clear", ['mode' => 'messages'])
            ->assertStatus(403);

        $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->postJson("/api/v1/chat/conversations/{$conv1->id}/clear", ['mode' => 'messages'])
            ->assertStatus(403);

        $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->postJson("/api/v1/chat/conversations/{$conv1->id}/clear", ['mode' => 'delete'])
            ->assertStatus(403);

        $this->assertDatabaseHas('conversations', ['id' => $conv1->id]);
        $this->assertEquals(1, Message::where('conversation_id', $conv1->id)->count());
        $this->assertEquals(1, MessageAttachment::where('message_id', $msg1->id)->count());

        // 2. Exclusão em massa de conversas (clearAll) permanece desativada (403)
        $this->withHeaders(['X-GIO-Sim-Profile' => 'subfisco'])
            ->postJson('/api/v1/chat/conversations/clear')
            ->assertStatus(403);

        $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->postJson('/api/v1/chat/conversations/clear')
            ->assertStatus(403);
    }

    public function test_administrador_ativo_recebe_todas_as_funcoes_e_auditor_consulta_ficam_somente_leitura(): void
    {
        $conv = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-40001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        // 1. Administrador do Sistema (status ativo + papel_global administrador_sistema) tem TODAS as funções
        $adminBoot = $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])->getJson('/api/v1/chat/bootstrap');
        $adminBoot->assertStatus(200);
        $adminBoot->assertJsonPath('access.is_active', true);
        $adminBoot->assertJsonPath('access.is_admin', true);
        $adminBoot->assertJsonPath('access.papel_global', 'administrador_sistema');
        $adminBoot->assertJsonPath('access.read_only', false);
        $adminBoot->assertJsonPath('access.permissions.can_view_all_conversations', true);
        $adminBoot->assertJsonPath('access.permissions.can_view_companies_directory', true);
        $adminBoot->assertJsonPath('access.permissions.can_view_all_projects', true);
        $adminBoot->assertJsonPath('access.permissions.can_open_chat', true);
        $adminBoot->assertJsonPath('access.permissions.can_open_for_any_company', true);
        $adminBoot->assertJsonPath('access.permissions.can_reply', true);
        $adminBoot->assertJsonPath('access.permissions.can_forward_sector', true);
        $adminBoot->assertJsonPath('access.permissions.can_close_ticket', true);
        $adminBoot->assertJsonPath('access.permissions.can_clear_conversation', false);
        $adminBoot->assertJsonPath('access.permissions.can_clear_all', false);
        $adminBoot->assertJsonPath('access.permissions.can_delete_inactive_conversation', true);
        $adminBoot->assertJsonPath('access.permissions.can_view_trash', true);
        $adminBoot->assertJsonPath('access.permissions.can_switch_sender', false);

        // Admin sempre responde como Atendente (nunca alterna para Empresa)
        $adminMsg = $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->postJson("/api/v1/chat/conversations/{$conv->id}/messages", [
                'content' => 'Resposta oficial do atendimento.',
                'as_company' => true,
            ]);
        $adminMsg->assertStatus(201);
        $adminMsg->assertJsonPath('message.user_id', 1);
        $adminMsg->assertJsonPath('message.author_name', 'Atendente (SUBFISCO)');

        // 2. Perfis somente leitura do GIO (Auditor-Geral e Consulta) visualizam tudo mas NÃO alteram/escrevem (403)
        foreach (['auditor', 'consulta'] as $roProfile) {
            $headers = ['X-GIO-Sim-Profile' => $roProfile];

            $boot = $this->withHeaders($headers)->getJson('/api/v1/chat/bootstrap');
            $boot->assertStatus(200);
            $boot->assertJsonPath('access.is_admin', false);
            $boot->assertJsonPath('access.read_only', true);
            $boot->assertJsonPath('access.permissions.can_reply', false);
            $boot->assertJsonPath('access.permissions.can_forward_sector', false);
            $boot->assertJsonPath('access.permissions.can_close_ticket', false);
            $boot->assertJsonPath('access.permissions.can_clear_conversation', false);
            $boot->assertJsonPath('access.permissions.can_clear_all', false);

            // Pode ler conversa, empresas e obras
            $this->withHeaders($headers)->getJson("/api/v1/chat/conversations/{$conv->id}")->assertStatus(200);
            $this->withHeaders($headers)->getJson('/api/v1/gio/companies')->assertStatus(200);
            $this->withHeaders($headers)->getJson('/api/v1/gio/projects')->assertStatus(200);

            // Bloqueado em toda mutação (403)
            $this->withHeaders($headers)->postJson("/api/v1/chat/conversations/{$conv->id}/messages", [
                'content' => 'Tentativa de escrita somente leitura',
            ])->assertStatus(403);
            $this->withHeaders($headers)->postJson("/api/v1/chat/conversations/{$conv->id}/forward", [
                'target_sector' => 'financas',
                'reason' => 'Teste',
            ])->assertStatus(403);
            $this->withHeaders($headers)->postJson("/api/v1/chat/conversations/{$conv->id}/close")->assertStatus(403);
            $this->withHeaders($headers)->postJson("/api/v1/chat/conversations/{$conv->id}/clear")->assertStatus(403);
            $this->withHeaders($headers)->postJson('/api/v1/chat/conversations/clear')->assertStatus(403);
        }
    }

    public function test_aba_chats_concluidos_separa_encerrados_e_respeita_isolamento_de_acesso(): void
    {
        $convMarengeConcluido = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição encerrada',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-50001',
            'current_sector' => 'financas',
            'status' => 'concluido',
        ]);

        $convEnexConcluido = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Vistoria encerrada',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-50002',
            'current_sector' => 'subfisco',
            'status' => 'concluido',
        ]);

        $convEnexAtivo = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Novo contato ativo',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-50003',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        // 1. Admin: aba ativa mostra só 1 (ENEX ativo); aba concluídos mostra os 2 concluídos
        $adminAtivos = $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->getJson('/api/v1/chat/bootstrap?status=ativos');
        $adminAtivos->assertStatus(200);
        $adminAtivos->assertJsonPath('counts.todos', 1);
        $adminAtivos->assertJsonPath('counts.concluidos', 2);
        $adminAtivos->assertJsonCount(1, 'conversations');
        $adminAtivos->assertJsonPath('conversations.0.id', $convEnexAtivo->id);

        $adminConcluidos = $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->getJson('/api/v1/chat/conversations?status=concluidos');
        $adminConcluidos->assertStatus(200);
        $adminConcluidos->assertJsonCount(2, 'conversations');

        // 2. Chat concluído não aceita novas mensagens (somente visualização)
        $this->withHeaders(['X-GIO-Sim-Profile' => 'admin'])
            ->postJson("/api/v1/chat/conversations/{$convMarengeConcluido->id}/messages", [
                'content' => 'Tentativa em chat encerrado',
            ])
            ->assertStatus(422);

        // 3. Empresa MARENGE (75): vê APENAS seu próprio chat concluído (nunca o da ENEX!)
        $marengeConcluidos = $this->withHeaders([
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ])->getJson('/api/v1/chat/bootstrap?status=concluidos');
        $marengeConcluidos->assertStatus(200);
        $marengeConcluidos->assertJsonPath('counts.todos', 0);
        $marengeConcluidos->assertJsonPath('counts.concluidos', 1);
        $marengeConcluidos->assertJsonCount(1, 'conversations');
        $marengeConcluidos->assertJsonPath('conversations.0.id', $convMarengeConcluido->id);

        // 4. Setor Finanças: vê APENAS concluídos da fila financas (nunca o da subfisco!)
        $finConcluidos = $this->withHeaders(['X-GIO-Sim-Profile' => 'financas'])
            ->getJson('/api/v1/chat/conversations?status=concluidos');
        $finConcluidos->assertStatus(200);
        $finConcluidos->assertJsonPath('counts.concluidos', 1);
        $finConcluidos->assertJsonCount(1, 'conversations');
        $finConcluidos->assertJsonPath('conversations.0.id', $convMarengeConcluido->id);

        // ENEX concluído pertence à subfisco, não a financas
        $this->assertNotEquals($convEnexConcluido->id, $finConcluidos->json('conversations.0.id'));
    }

    public function test_filtro_invisivel_bloqueia_palavroes_e_xingamentos_sem_falsos_positivos(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        // 1. Texto técnico de obra/SEI (com palavras que contêm substrings sensíveis) passa normalmente
        $cleanIntake = $this->withHeaders($headersEmpresa)->postJson('/api/v1/chat/company-intake', [
            'subject' => 'Dúvida sobre Medição / Pagamento',
            'contact_person' => 'Engenheiro Responsável',
            'processo_sei' => 'SEI-330001/001275/2024',
            'message' => 'Solicito confirmação da medição do contrato 012/2025 referente à execução de calçamento, escavação com picareta, tubulação ladrão do reservatório, disputa licitatória, análise de custos, cumprimento do documento público e recurso no computador.',
        ]);
        $cleanIntake->assertStatus(201);
        $cleanIntake->assertJsonPath(
            'conversation.subtitle',
            'Engenheiro Responsável • Dúvida sobre Medição / Pagamento'
        );
        $convId = (int) $cleanIntake->json('conversation.id');

        // 2. Bloqueia xingamentos, palavrões, acentos, letras repetidas, leetspeak, asterisco e separadores
        $badInputs = [
            'Que porra de atraso nessa medição!',
            'Vocês são uns idiotas e babacas.',
            'Vai tomar no cu com esse processo.',
            'Que caaaaralho, pooooorra!',
            'Isso é uma p0rr4 de m3rd@.',
            'Seu f.d.p ou p*ta falta de respeito.',
            'F-D-P sem noção, seu cuzão.',
        ];

        foreach ($badInputs as $badText) {
            $res = $this->withHeaders($headersEmpresa)->postJson("/api/v1/chat/conversations/{$convId}/messages", [
                'content' => $badText,
            ]);
            $res->assertStatus(422);
            $res->assertJsonPath('message', \App\Services\ContentModerationService::BLOCKED_MESSAGE);
        }

        // 3. Também bloqueia na abertura de atendimento, no motivo de encaminhamento e no despacho de conclusão
        $this->withHeaders($headersEmpresa)->postJson('/api/v1/chat/company-intake', [
            'subject' => 'Atendimento',
            'message' => 'Bando de vagabundo, resolvam logo!',
        ])->assertStatus(422);

        $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convId}/forward", [
            'target_sector' => 'financas',
            'reason' => 'Empresa sendo otária no atendimento.',
        ])->assertStatus(422);

        $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convId}/close", [
            'resolution_notes' => 'Resolvido essa merda.',
        ])->assertStatus(422);
    }

    public function test_filtros_aguardando_resposta_nao_lidas_e_concluidos_funcionam_com_rastreamento_real(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        // 1. Empresa MARENGE abre atendimento -> para Admin está Aguardando resposta e Não lida; para Empresa está Aguardando mas já Lida
        $openRes = $this->withHeaders($headersEmpresa)->postJson('/api/v1/chat/company-intake', [
            'subject' => 'Medição 03',
            'message' => 'Enviamos o boletim da medição 03 para validação da SUBFISCO.',
        ]);
        $openRes->assertStatus(201);
        $convId = (int) $openRes->json('conversation.id');

        $empBoot = $this->withHeaders($headersEmpresa)->getJson('/api/v1/chat/bootstrap?status=ativos');
        $empBoot->assertStatus(200);
        $empBoot->assertJsonPath('counts.aguardando', 1);
        $empBoot->assertJsonPath('counts.nao_lidas', 0);

        $adminAguardando = $this->withHeaders($headersAdmin)->getJson('/api/v1/chat/conversations?status=aguardando');
        $adminAguardando->assertStatus(200);
        $adminAguardando->assertJsonCount(1, 'conversations');
        $adminAguardando->assertJsonPath('counts.aguardando', 1);
        $adminAguardando->assertJsonPath('counts.nao_lidas', 1);
        $adminAguardando->assertJsonPath('conversations.0.awaiting_reply', true);
        $adminAguardando->assertJsonPath('conversations.0.unread_count', 1);

        $adminNaoLidas = $this->withHeaders($headersAdmin)->getJson('/api/v1/chat/conversations?status=nao_lidas');
        $adminNaoLidas->assertStatus(200);
        $adminNaoLidas->assertJsonCount(1, 'conversations');
        $adminNaoLidas->assertJsonPath('conversations.0.id', $convId);

        // 2. Peek (mark_read=0) não limpa não lidas; abrir explicitamente (mark_read=1) marca como lida mas continua aguardando resposta
        $this->withHeaders($headersAdmin)
            ->getJson("/api/v1/chat/conversations/{$convId}?mark_read=0")
            ->assertStatus(200)
            ->assertJsonPath('counts.nao_lidas', 1);

        $this->withHeaders($headersAdmin)
            ->getJson("/api/v1/chat/conversations/{$convId}?mark_read=1")
            ->assertStatus(200)
            ->assertJsonPath('counts.nao_lidas', 0)
            ->assertJsonPath('counts.aguardando', 1);

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=nao_lidas')
            ->assertStatus(200)
            ->assertJsonCount(0, 'conversations');

        // 3. Admin responde -> deixa de ficar "Aguardando resposta" e vira "Não lida" para a Empresa MARENGE
        $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convId}/messages", [
            'content' => 'Boletim recebido e conferido pela equipe técnica.',
        ])->assertStatus(201);

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=aguardando')
            ->assertStatus(200)
            ->assertJsonCount(0, 'conversations')
            ->assertJsonPath('counts.aguardando', 0);

        $empNaoLidas = $this->withHeaders($headersEmpresa)->getJson('/api/v1/chat/conversations?status=nao_lidas');
        $empNaoLidas->assertStatus(200);
        $empNaoLidas->assertJsonCount(1, 'conversations');
        $empNaoLidas->assertJsonPath('counts.nao_lidas', 1);
        $empNaoLidas->assertJsonPath('conversations.0.unread_count', 1);

        // 4. Empresa abre e lê a resposta -> zera não lidas da Empresa
        $this->withHeaders($headersEmpresa)
            ->getJson("/api/v1/chat/conversations/{$convId}?mark_read=1")
            ->assertStatus(200)
            ->assertJsonPath('counts.nao_lidas', 0);

        // 5. Admin conclui -> aparece no filtro "Chats concluídos" e sai dos ativos
        $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convId}/close", [
            'resolution_notes' => 'Medição validada com sucesso.',
        ])->assertStatus(200);

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=concluidos')
            ->assertStatus(200)
            ->assertJsonCount(1, 'conversations')
            ->assertJsonPath('counts.concluidos', 1)
            ->assertJsonPath('counts.todos', 0);
    }

    public function test_mensagem_individual_pode_ser_editada_e_excluida_em_ate_30_segundos_pelo_autor(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        $baseTime = Carbon::create(2026, 12, 2, 12, 0, 0);
        Carbon::setTestNow($baseTime);

        try {
            $openRes = $this->withHeaders($headersEmpresa)->postJson('/api/v1/chat/company-intake', [
                'subject' => 'Vistoria',
                'message' => 'Mensagem inicial da empresa.',
            ]);
            $openRes->assertStatus(201);
            $convId = (int) $openRes->json('conversation.id');
            $systemMsgId = (int) $openRes->json('messages.0.id');
            $empMsgId = (int) $openRes->json('messages.1.id');

            // 1. Passam 10s -> Empresa clica em Editar (restam 20s) e o cronômetro PAUSA
            Carbon::setTestNow($baseTime->copy()->addSeconds(10));
            $startRes = $this->withHeaders($headersEmpresa)
                ->postJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}/start-edit");
            $startRes->assertStatus(200);
            $startRes->assertJsonPath('editing', true);
            $startRes->assertJsonPath('remaining_seconds', 20);

            // 2. Empresa passa 60s inteiros escrevendo (t+70s > 30s!) -> tempo permanece pausado em 20s e salvar funciona!
            Carbon::setTestNow($baseTime->copy()->addSeconds(70));
            $detailWhileEditing = $this->withHeaders($headersEmpresa)
                ->getJson("/api/v1/chat/conversations/{$convId}?mark_read=0");
            $detailWhileEditing->assertStatus(200);
            $detailWhileEditing->assertJsonPath('messages.1.edit_paused', true);
            $detailWhileEditing->assertJsonPath('messages.1.edit_remaining_seconds', 20);

            // Edição também passa pelo filtro anti-palavrões (422) sem perder a pausa
            $this->withHeaders($headersEmpresa)->patchJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}", [
                'content' => 'Que porra de sistema.',
            ])->assertStatus(422);

            // Salvar edição válida após 60s de pausa -> 200 + is_edited=true + cronômetro retoma de 20s!
            $editRes = $this->withHeaders($headersEmpresa)->patchJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}", [
                'content' => 'Mensagem inicial da empresa (corrigida após edição longa).',
            ]);
            $editRes->assertStatus(200);
            $editRes->assertJsonPath('message.content', 'Mensagem inicial da empresa (corrigida após edição longa).');
            $editRes->assertJsonPath('message.is_edited', true);
            $editRes->assertJsonPath('message.edit_paused', false);
            $editRes->assertJsonPath('message.edit_remaining_seconds', 20);

            // 3. Mais 5s correm (restam 15s) -> clica Editar, espera 40s e clica Cancelar -> retoma exatamente em 15s
            Carbon::setTestNow($baseTime->copy()->addSeconds(75));
            $this->withHeaders($headersEmpresa)
                ->postJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}/start-edit")
                ->assertStatus(200)
                ->assertJsonPath('remaining_seconds', 15);

            Carbon::setTestNow($baseTime->copy()->addSeconds(115));
            $this->withHeaders($headersEmpresa)
                ->postJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}/cancel-edit")
                ->assertStatus(200)
                ->assertJsonPath('editing', false)
                ->assertJsonPath('remaining_seconds', 15);

            // 4. Admin não pode editar nem excluir mensagem da Empresa nem mensagem de sistema (403)
            $this->withHeaders($headersAdmin)->patchJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}", [
                'content' => 'Tentativa indevida',
            ])->assertStatus(403);
            $this->withHeaders($headersAdmin)->deleteJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}")
                ->assertStatus(403);
            $this->withHeaders($headersAdmin)->deleteJson("/api/v1/chat/conversations/{$convId}/messages/{$systemMsgId}")
                ->assertStatus(403);

            // 5. Após esgotar os 15s restantes (t+131s), start-edit, PATCH e DELETE expiram (422)
            Carbon::setTestNow($baseTime->copy()->addSeconds(131));
            $this->withHeaders($headersEmpresa)
                ->postJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}/start-edit")
                ->assertStatus(422);
            $this->withHeaders($headersEmpresa)->patchJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}", [
                'content' => 'Tentativa após prazo expirado.',
            ])->assertStatus(422);
            $this->withHeaders($headersEmpresa)->deleteJson("/api/v1/chat/conversations/{$convId}/messages/{$empMsgId}")
                ->assertStatus(422);

            // 6. Admin envia mensagem própria, pausa confirmação de exclusão por 40s e exclui com sucesso
            $staffMsgRes = $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convId}/messages", [
                'content' => 'Agendamento de vistoria para amanhã às 09h.',
            ]);
            $staffMsgRes->assertStatus(201);
            $staffMsgId = (int) $staffMsgRes->json('message.id');

            // Empresa não pode excluir mensagem do Atendente (403)
            $this->withHeaders($headersEmpresa)->deleteJson("/api/v1/chat/conversations/{$convId}/messages/{$staffMsgId}")
                ->assertStatus(403);

            // Clica em Excluir dentro dos 30s (t+140s), espera 40s na confirmação (t+180s) e confirma exclusão -> 200!
            Carbon::setTestNow($baseTime->copy()->addSeconds(140));
            $this->withHeaders($headersAdmin)
                ->postJson("/api/v1/chat/conversations/{$convId}/messages/{$staffMsgId}/start-edit")
                ->assertStatus(200);

            Carbon::setTestNow($baseTime->copy()->addSeconds(180));
            $this->withHeaders($headersAdmin)->deleteJson("/api/v1/chat/conversations/{$convId}/messages/{$staffMsgId}")
                ->assertStatus(200)
                ->assertJsonPath('deleted', true);
            $this->assertDatabaseMissing('messages', ['id' => $staffMsgId]);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_admin_pode_excluir_chats_inativos_ou_sem_mensagens_com_filtro_lixeira_e_restauracao(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersSubfisco = ['X-GIO-Sim-Profile' => 'subfisco'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        // 1. Chat ATIVO com mensagem recente -> NÃO pode ser excluído (422)
        $convAtiva = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição ativa',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-70001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        Message::create([
            'conversation_id' => $convAtiva->id,
            'user_id' => 999,
            'author_name' => 'MARENGE',
            'author_role' => 'Empresa Contratada',
            'content' => 'Conversa em andamento com mensagem recente.',
        ]);

        // 2. Conversa SEM MENSAGENS (apenas banner de sistema ou 0 msgs) -> elegível para Lixeira
        $convVazia = Conversation::create([
            'type' => 'direta',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Sem mensagens',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-70002',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        Message::create([
            'conversation_id' => $convVazia->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas — Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => 'Banner inicial sem nenhuma mensagem de participante.',
        ]);

        // 3. Chat INATIVO (concluído) -> elegível para Lixeira
        $convConcluida = Conversation::create([
            'type' => 'obra',
            'title' => 'CONSTRUTORA AXIAL LTDA',
            'subtitle' => 'Atendimento encerrado',
            'gio_empresa_id' => 33,
            'protocol' => 'EMP-2026-70003',
            'current_sector' => 'financas',
            'status' => 'concluido',
        ]);
        Message::create([
            'conversation_id' => $convConcluida->id,
            'user_id' => 1,
            'author_name' => 'Atendente (FINANCAS)',
            'author_role' => 'FINANCAS',
            'content' => 'Encerrado com pagamento liquidado.',
        ]);

        // 4. Chat INATIVO por tempo (> 7 dias sem movimentação) -> elegível para Lixeira
        $convSemMovimento = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Parado há 10 dias',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-70004',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        $oldMsg = Message::create([
            'conversation_id' => $convSemMovimento->id,
            'user_id' => 999,
            'author_name' => 'MARENGE',
            'author_role' => 'Empresa Contratada',
            'content' => 'Mensagem antiga há 10 dias.',
        ]);
        Message::where('id', $oldMsg->id)->update(['created_at' => now()->subDays(10), 'updated_at' => now()->subDays(10)]);
        Conversation::where('id', $convSemMovimento->id)->update(['updated_at' => now()->subDays(10)]);

        // Chat ativo não pode ser enviado à lixeira nem pelo Admin (422)
        $this->withHeaders($headersAdmin)
            ->deleteJson("/api/v1/chat/conversations/{$convAtiva->id}")
            ->assertStatus(422);

        // Perfis não-admin (SUBFISCO e Empresa) são bloqueados (403) mesmo em conversa vazia
        $this->withHeaders($headersSubfisco)
            ->deleteJson("/api/v1/chat/conversations/{$convVazia->id}")
            ->assertStatus(403);
        $this->withHeaders($headersEmpresa)
            ->deleteJson("/api/v1/chat/conversations/{$convVazia->id}")
            ->assertStatus(403);

        // Admin move conversa sem mensagens, chat concluído e chat parado > 7 dias para a Lixeira
        $this->withHeaders($headersAdmin)
            ->deleteJson("/api/v1/chat/conversations/{$convVazia->id}")
            ->assertStatus(200)
            ->assertJsonPath('trashed', true)
            ->assertJsonPath('counts.lixeira', 1);

        $this->withHeaders($headersAdmin)
            ->deleteJson("/api/v1/chat/conversations/{$convConcluida->id}")
            ->assertStatus(200)
            ->assertJsonPath('trashed', true)
            ->assertJsonPath('counts.lixeira', 2);

        $this->withHeaders($headersAdmin)
            ->deleteJson("/api/v1/chat/conversations/{$convSemMovimento->id}")
            ->assertStatus(200)
            ->assertJsonPath('trashed', true)
            ->assertJsonPath('counts.lixeira', 3);

        // Filtro Lixeira lista os 3 para Admin
        $lixeiraAdmin = $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=lixeira');
        $lixeiraAdmin->assertStatus(200);
        $lixeiraAdmin->assertJsonCount(3, 'conversations');
        $lixeiraAdmin->assertJsonPath('counts.lixeira', 3);
        $lixeiraAdmin->assertJsonPath('conversations.0.is_trashed', true);

        // Admin consegue abrir detalhes de conversa na Lixeira; SUBFISCO/Empresa recebem 403 e lista vazia
        $this->withHeaders($headersAdmin)
            ->getJson("/api/v1/chat/conversations/{$convVazia->id}")
            ->assertStatus(200)
            ->assertJsonPath('conversation.is_trashed', true);

        $this->withHeaders($headersSubfisco)
            ->getJson('/api/v1/chat/conversations?status=lixeira')
            ->assertStatus(200)
            ->assertJsonCount(0, 'conversations')
            ->assertJsonPath('counts.lixeira', 0);

        $this->withHeaders($headersSubfisco)
            ->getJson("/api/v1/chat/conversations/{$convVazia->id}")
            ->assertStatus(403);

        // Admin restaura conversa concluída da Lixeira -> volta à lista e reduz contador da lixeira
        $this->withHeaders($headersSubfisco)
            ->postJson("/api/v1/chat/conversations/{$convConcluida->id}/restore")
            ->assertStatus(403);

        $this->withHeaders($headersAdmin)
            ->postJson("/api/v1/chat/conversations/{$convConcluida->id}/restore")
            ->assertStatus(200)
            ->assertJsonPath('restored', true)
            ->assertJsonPath('conversation.is_trashed', false)
            ->assertJsonPath('counts.lixeira', 2)
            ->assertJsonPath('counts.concluidos', 1);

        // Exclusão permanente está desativada mesmo para Admin (403) — conversa permanece preservada na Lixeira
        $this->withHeaders($headersAdmin)
            ->deleteJson("/api/v1/chat/conversations/{$convVazia->id}/permanent")
            ->assertStatus(403);

        $this->assertSoftDeleted('conversations', ['id' => $convVazia->id]);
    }

    public function test_obras_retorna_active_conversation_id_apenas_para_chats_em_andamento(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];

        $initial = $this->withHeaders($headersAdmin)->getJson('/api/v1/gio/projects?per_page=5');
        $initial->assertStatus(200);
        $projects = $initial->json('data', []);
        if (empty($projects)) {
            $this->markTestSkipped('Banco GIO indisponível no ambiente de teste.');
        }

        $obra = $projects[0];
        $obraId = (int) $obra['id_obra'];

        // Sem atendimento aberto -> active_conversation_id deve ser null
        $this->assertNull($obra['active_conversation_id']);

        // Cria atendimento EM ANDAMENTO vinculado à obra -> deve retornar o ID do chat
        $conv = Conversation::create([
            'type' => 'obra',
            'title' => (string) ($obra['nome_empresa'] ?? 'EMPRESA TESTE'),
            'subtitle' => 'Acompanhamento de obra',
            'obra_id' => $obraId,
            'gio_empresa_id' => (int) ($obra['id_empresa'] ?? 0) ?: null,
            'protocol' => 'EMP-2026-88001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        $withActive = $this->withHeaders($headersAdmin)->getJson('/api/v1/gio/projects?per_page=5');
        $withActive->assertStatus(200);
        $matched = collect($withActive->json('data'))->firstWhere('id_obra', $obraId);
        $this->assertNotNull($matched);
        $this->assertSame($conv->id, $matched['active_conversation_id']);
        $this->assertSame('EMP-2026-88001', $matched['active_conversation_protocol']);

        // Setor Finanças (sem acesso à fila subfisco) NÃO recebe botão "Ir para chat" dessa obra
        $finView = $this->withHeaders(['X-GIO-Sim-Profile' => 'financas'])->getJson('/api/v1/gio/projects?per_page=5');
        $finView->assertStatus(200);
        $finMatched = collect($finView->json('data'))->firstWhere('id_obra', $obraId);
        if ($finMatched !== null) {
            $this->assertNull($finMatched['active_conversation_id']);
        }

        // Ao concluir a conversa -> deixa de estar em andamento e active_conversation_id volta a ser null
        $conv->update(['status' => 'concluido']);
        $afterClose = $this->withHeaders($headersAdmin)->getJson('/api/v1/gio/projects?per_page=5');
        $afterClose->assertStatus(200);
        $afterMatched = collect($afterClose->json('data'))->firstWhere('id_obra', $obraId);
        $this->assertNotNull($afterMatched);
        $this->assertNull($afterMatched['active_conversation_id']);
    }

    public function test_motivo_de_transferencia_aparece_apenas_para_setor_responsavel_e_admin_nunca_para_empresa(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersSubfisco = ['X-GIO-Sim-Profile' => 'subfisco'];
        $headersFinancas = ['X-GIO-Sim-Profile' => 'financas'];
        $headersAuditor = ['X-GIO-Sim-Profile' => 'auditor'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        $conv = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Engenheiro • Medição',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-91001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        $motivoFinancas = 'Análise interna de glosa e conferência sigilosa de saldo SIAFE.';
        $this->withHeaders($headersSubfisco)
            ->postJson("/api/v1/chat/conversations/{$conv->id}/forward", [
                'target_sector' => 'financas',
                'reason' => $motivoFinancas,
            ])
            ->assertStatus(200);

        // 1. ADMIN vê o motivo em messages, forwarding_history e last_message
        $adminShow = $this->withHeaders($headersAdmin)->getJson("/api/v1/chat/conversations/{$conv->id}");
        $adminShow->assertStatus(200);
        $adminShow->assertJsonPath('conversation.forwarding_history.0.reason', $motivoFinancas);
        $this->assertStringContainsString($motivoFinancas, (string) $adminShow->json('messages.0.content'));
        $this->assertStringContainsString($motivoFinancas, (string) $adminShow->json('conversation.last_message.content'));

        // 2. SETOR RESPONSÁVEL (Finanças) vê o motivo em messages, forwarding_history e last_message
        $finShow = $this->withHeaders($headersFinancas)->getJson("/api/v1/chat/conversations/{$conv->id}");
        $finShow->assertStatus(200);
        $finShow->assertJsonPath('conversation.forwarding_history.0.reason', $motivoFinancas);
        $this->assertStringContainsString($motivoFinancas, (string) $finShow->json('messages.0.content'));
        $this->assertStringContainsString($motivoFinancas, (string) $finShow->json('conversation.last_message.content'));

        // 3. EMPRESA NÃO vê o motivo em NENHUM campo (messages, last_message, forwarding_history nem listagem)
        $empShow = $this->withHeaders($headersEmpresa)->getJson("/api/v1/chat/conversations/{$conv->id}");
        $empShow->assertStatus(200);
        $empShow->assertJsonPath('conversation.forwarding_history.0.reason', null);
        $this->assertStringNotContainsString($motivoFinancas, (string) $empShow->json('messages.0.content'));
        $this->assertStringNotContainsString('Motivo:', (string) $empShow->json('messages.0.content'));
        $this->assertStringContainsString('Atendimento transferido pela SUBFISCO para Setor de Finanças.', (string) $empShow->json('messages.0.content'));
        $this->assertStringNotContainsString($motivoFinancas, (string) $empShow->json('conversation.last_message.content'));

        $empList = $this->withHeaders($headersEmpresa)->getJson('/api/v1/chat/conversations');
        $empList->assertStatus(200);
        $empList->assertJsonPath('conversations.0.forwarding_history.0.reason', null);
        $this->assertStringNotContainsString($motivoFinancas, (string) $empList->json('conversations.0.last_message.content'));

        // 4. Setor NÃO responsável (SUBFISCO após transferir para Finanças) e Auditor NÃO veem o motivo destinado a Finanças
        foreach ([$headersSubfisco, $headersAuditor] as $otherHeaders) {
            $otherShow = $this->withHeaders($otherHeaders)->getJson("/api/v1/chat/conversations/{$conv->id}");
            $otherShow->assertStatus(200);
            $otherShow->assertJsonPath('conversation.forwarding_history.0.reason', null);
            $this->assertStringNotContainsString($motivoFinancas, (string) $otherShow->json('messages.0.content'));
            $this->assertStringNotContainsString('Motivo:', (string) $otherShow->json('messages.0.content'));
        }

        // 5. Finanças devolve para SUBFISCO -> agora SUBFISCO é o setor responsável desse encaminhamento e vê o novo motivo; Empresa continua sem ver
        $motivoRetorno = 'Necessária vistoria complementar no canteiro antes da liquidação.';
        $this->withHeaders($headersFinancas)
            ->postJson("/api/v1/chat/conversations/{$conv->id}/forward", [
                'target_sector' => 'subfisco',
                'reason' => $motivoRetorno,
            ])
            ->assertStatus(200);

        $subShow = $this->withHeaders($headersSubfisco)->getJson("/api/v1/chat/conversations/{$conv->id}");
        $subShow->assertStatus(200);
        $subShow->assertJsonPath('conversation.forwarding_history.0.reason', null);
        $subShow->assertJsonPath('conversation.forwarding_history.1.reason', $motivoRetorno);
        $this->assertStringNotContainsString($motivoFinancas, (string) $subShow->json('messages.0.content'));
        $this->assertStringContainsString($motivoRetorno, (string) $subShow->json('messages.1.content'));

        $empShowAfter = $this->withHeaders($headersEmpresa)->getJson("/api/v1/chat/conversations/{$conv->id}");
        $empShowAfter->assertStatus(200);
        $empShowAfter->assertJsonPath('conversation.forwarding_history.1.reason', null);
        $this->assertStringNotContainsString($motivoRetorno, (string) $empShowAfter->json('messages.1.content'));
    }

    public function test_empresa_nao_recebe_links_do_gio_e_chat_suporta_formatacao_html_segura_sem_xss(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        // 1. Empresa NÃO recebe o app 'gio' no alternador nem URLs internas do portal GIO
        $empBoot = $this->withHeaders($headersEmpresa)->getJson('/api/v1/chat/bootstrap');
        $empBoot->assertStatus(200);
        $empAppSlugs = collect($empBoot->json('ecosystem_apps'))->pluck('slug')->all();
        $this->assertSame(['empresas'], $empAppSlugs);
        $this->assertNotContains('gio', $empAppSlugs);
        $this->assertSame('', (string) $empBoot->json('gio.portal_url'));

        // Admin e SUBFISCO continuam recebendo o portal GIO no alternador e nas conversas/obras
        $headersSubfisco = ['X-GIO-Sim-Profile' => 'subfisco'];
        foreach ([$headersAdmin, $headersSubfisco] as $staffHeaders) {
            $staffBoot = $this->withHeaders($staffHeaders)->getJson('/api/v1/chat/bootstrap');
            $staffBoot->assertStatus(200);
            $this->assertContains('gio', collect($staffBoot->json('ecosystem_apps'))->pluck('slug')->all());
            $this->assertNotSame('', (string) $staffBoot->json('gio.portal_url'));
        }

        // 2. Projetos da própria empresa vêm com portal_obra_url = null para perfil Empresa
        $empProjectsRes = $this->withHeaders($headersEmpresa)->getJson('/api/v1/gio/companies/75/projects');
        $empProjectsRes->assertStatus(200);
        foreach ($empProjectsRes->json('projects', []) as $proj) {
            $this->assertNull($proj['portal_obra_url']);
        }

        // 3. Conversa vinculada a obra: Empresa recebe portal_obra_url = null; Admin continua recebendo a URL da obra
        $conv = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Engenheiro • Medição',
            'obra_id' => 1234,
            'gio_empresa_id' => 75,
            'processo_sei' => '012/2025',
            'protocol' => 'EMP-2026-92001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        $this->withHeaders($headersEmpresa)
            ->getJson("/api/v1/chat/conversations/{$conv->id}")
            ->assertStatus(200)
            ->assertJsonPath('conversation.portal_obra_url', null);

        foreach ([$headersAdmin, $headersSubfisco] as $staffHeaders) {
            $staffConvRes = $this->withHeaders($staffHeaders)
                ->getJson("/api/v1/chat/conversations/{$conv->id}")
                ->assertStatus(200);
            $this->assertStringContainsString('/projetos/1234', (string) $staffConvRes->json('conversation.portal_obra_url'));
        }

        // 4. Formatação HTML segura é preservada e XSS (<script>, onerror, javascript:) é removido
        $htmlPayload = '<b>Medição 04</b><ul><li>Planilha <i>aprovada</i></li></ul>'
            . '<a href="https://obras.rj.gov.br/doc" onclick="alert(1)">Documento</a> '
            . '<a href="javascript:alert(2)">Link Malicioso</a>'
            . '<script>alert("xss")</script><img src="x" onerror="alert(3)">';

        $sendRes = $this->withHeaders($headersEmpresa)->postJson("/api/v1/chat/conversations/{$conv->id}/messages", [
            'content' => $htmlPayload,
        ]);
        $sendRes->assertStatus(201);

        $savedHtml = (string) $sendRes->json('message.content');
        $msgId = (int) $sendRes->json('message.id');

        $this->assertStringContainsString('<b>Medição 04</b>', $savedHtml);
        $this->assertStringContainsString('<ul><li>Planilha <i>aprovada</i></li></ul>', $savedHtml);
        $this->assertStringContainsString('href="https://obras.rj.gov.br/doc"', $savedHtml);
        $this->assertStringContainsString('rel="noopener noreferrer"', $savedHtml);
        $this->assertStringContainsString('target="_blank"', $savedHtml);
        $this->assertStringNotContainsString('<script', $savedHtml);
        $this->assertStringNotContainsString('<img', $savedHtml);
        $this->assertStringNotContainsString('onclick', $savedHtml);
        $this->assertStringNotContainsString('onerror', $savedHtml);
        $this->assertStringNotContainsString('javascript:', $savedHtml);

        // Prévia last_message.content na lista lateral é texto limpo sem tags HTML
        $listRes = $this->withHeaders($headersEmpresa)->getJson('/api/v1/chat/conversations');
        $listRes->assertStatus(200);
        $preview = (string) $listRes->json('conversations.0.last_message.content');
        $this->assertStringNotContainsString('<b>', $preview);
        $this->assertStringNotContainsString('<ul>', $preview);
        $this->assertStringContainsString('Medição 04', $preview);
        $this->assertStringContainsString('Planilha aprovada', $preview);

        // 5. Filtro de moderação bloqueia palavrão mesmo fragmentado por tags HTML (422)
        $this->withHeaders($headersEmpresa)->postJson("/api/v1/chat/conversations/{$conv->id}/messages", [
            'content' => '<b>p</b>o<i>rra</i> de atraso',
        ])->assertStatus(422);

        // 6. Edição (PATCH) também sanitiza HTML e bloqueia XSS
        $editRes = $this->withHeaders($headersEmpresa)->patchJson("/api/v1/chat/conversations/{$conv->id}/messages/{$msgId}", [
            'content' => '<u>Atualizado</u><script>evil()</script>',
        ]);
        $editRes->assertStatus(200);
        $this->assertSame('<u>Atualizado</u>', (string) $editRes->json('message.content'));
    }

    public function test_conclusao_de_chat_persiste_fase_de_encerramento_e_permite_filtro_por_status(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];

        $convSucesso = Conversation::create([
            'type' => 'obra',
            'title' => 'EMPRESA A LTDA',
            'subtitle' => 'Medição 01',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-93001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        $convSemi = Conversation::create([
            'type' => 'obra',
            'title' => 'EMPRESA B LTDA',
            'subtitle' => 'Pendência documental',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-93002',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        $convNao = Conversation::create([
            'type' => 'obra',
            'title' => 'EMPRESA C LTDA',
            'subtitle' => 'Solicitação inviável',
            'gio_empresa_id' => 33,
            'protocol' => 'EMP-2026-93003',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        // Status de conclusão inválido retorna 422
        $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convSucesso->id}/close", [
            'conclusion_status' => 'fase_inexistente',
            'resolution_notes' => 'Teste',
        ])->assertStatus(422);

        // 1. Concluído com Sucesso (padrão quando omitido)
        $res1 = $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convSucesso->id}/close", [
            'resolution_notes' => 'Medição validada integralmente.',
        ]);
        $res1->assertStatus(200)
            ->assertJsonPath('conversation.status', 'concluido')
            ->assertJsonPath('conversation.conclusion_status', 'concluido_sucesso')
            ->assertJsonPath('conversation.conclusion_status_label', 'Concluído com Sucesso');
        $this->assertStringContainsString('Concluído com Sucesso', (string) $res1->json('audit_message.content'));

        // 2. Semi-concluído
        $res2 = $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convSemi->id}/close", [
            'conclusion_status' => 'semi_concluido',
            'resolution_notes' => 'Etapa 1 aprovada; aguarda complemento.',
        ]);
        $res2->assertStatus(200)
            ->assertJsonPath('conversation.conclusion_status', 'semi_concluido')
            ->assertJsonPath('conversation.conclusion_status_label', 'Semi-concluído');
        $this->assertStringContainsString('Semi-concluído', (string) $res2->json('audit_message.content'));

        // 3. Não Concluído
        $res3 = $this->withHeaders($headersAdmin)->postJson("/api/v1/chat/conversations/{$convNao->id}/close", [
            'conclusion_status' => 'nao_concluido',
            'resolution_notes' => 'Documentação obrigatória não apresentada.',
        ]);
        $res3->assertStatus(200)
            ->assertJsonPath('conversation.conclusion_status', 'nao_concluido')
            ->assertJsonPath('conversation.conclusion_status_label', 'Não Concluído');

        // Filtro por fase de conclusão retorna apenas as conversas daquela fase
        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=concluidos')
            ->assertStatus(200)
            ->assertJsonCount(3, 'conversations');

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=concluidos&conclusion_status=semi_concluido')
            ->assertStatus(200)
            ->assertJsonCount(1, 'conversations')
            ->assertJsonPath('conversations.0.id', $convSemi->id)
            ->assertJsonPath('conversations.0.conclusion_status', 'semi_concluido');

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/chat/conversations?status=concluidos&conclusion_status=nao_concluido')
            ->assertStatus(200)
            ->assertJsonCount(1, 'conversations')
            ->assertJsonPath('conversations.0.id', $convNao->id);
    }

    public function test_login_e_primeiro_acesso_de_empresas_com_token_proprio_isolado_e_logout(): void
    {
        Mail::fake();

        $this->app->instance(GioIntegrationService::class, new class extends GioIntegrationService {
            public function checkDatabaseStatus(): array
            {
                return [
                    'connected' => true,
                    'driver' => 'pgsql',
                    'host' => '10.11.130.195',
                    'database' => 'db_sgo_homo',
                    'ping_ms' => 1.0,
                    'message' => 'OK',
                ];
            }

            public function findCompanyByCnpj(string $cnpjDigits): ?array
            {
                if ($cnpjDigits === '19304206000133') {
                    return [
                        'id_empresa' => 75,
                        'nome_empresa' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
                        'cnpj' => '19.304.206/0001-33',
                        'cnpj_digits' => '19304206000133',
                        'registered_email' => 'contato@marenge.test',
                    ];
                }

                return null;
            }
        });

        // Cria conversas de duas empresas diferentes para validar isolamento total da sessão de login
        $convMareng = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição 04',
            'obra_id' => 375,
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-94001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Vistoria',
            'obra_id' => 492,
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-94002',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);

        // 1. Criação direta de senha SEM código de validação por e-mail é bloqueada (422)
        $this->postJson('/api/v1/auth/company/register', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'contato@marenge.test',
            'password' => 'Segredo@123',
            'password_confirmation' => 'Segredo@123',
        ])->assertStatus(422);

        // 2. CNPJ não cadastrado no GIO é rejeitado na etapa 1 e não dispara e-mail (422)
        $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '00.000.000/0001-99',
            'email' => 'inexistente@empresa.test',
        ])->assertStatus(422);

        // 2b. E-mail pessoal (@gmail.com) é rejeitado (422)
        $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'usuario.pessoal@gmail.com',
        ])->assertStatus(422);

        // 2c. E-mail corporativo divergente do cadastrado no GIO para o CNPJ é rejeitado (422)
        $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'outro@marenge.test',
        ])->assertStatus(422);

        Mail::assertNothingSent();

        // 3. Etapa 1: CNPJ real da MARENGE (id_empresa = 75) envia código de 6 dígitos por giosuporte@obras.rj.gov.br
        $reqRes = $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'contato@marenge.test',
        ]);
        $reqRes->assertStatus(200)
            ->assertJsonPath('sent', true)
            ->assertJsonPath('sender', 'giosuporte@obras.rj.gov.br')
            ->assertJsonPath('email', 'contato@marenge.test')
            ->assertJsonPath('empresa.id_empresa', 75);

        $sentToken = '';
        Mail::assertSent(CompanyFirstAccessTokenMail::class, function (CompanyFirstAccessTokenMail $mail) use (&$sentToken) {
            $sentToken = $mail->token;
            $envelope = $mail->envelope();
            $this->assertSame('giosuporte@obras.rj.gov.br', $envelope->from?->address);
            $this->assertMatchesRegularExpression('/^\d{6}$/', $mail->token);

            return $mail->hasTo('contato@marenge.test');
        });
        $this->assertNotSame('', $sentToken);

        // 4. Código incorreto é rejeitado (422) sem ativar conta
        $wrongCode = $sentToken === '000000' ? '111111' : '000000';
        $this->postJson('/api/v1/auth/company/first-access/complete', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'contato@marenge.test',
            'token' => $wrongCode,
            'password' => 'Segredo@123',
            'password_confirmation' => 'Segredo@123',
        ])->assertStatus(422);

        // 4.1. Senhas fora do padrão obrigatório (mín. 8 chars, 1 maiúscula, 1 minúscula, 1 número e 1 especial) são rejeitadas (422) sem invalidar o código
        foreach (['Ab@1234', 'segredo@123', 'SEGREDO@123', 'Segredo@Abc', 'Segredo123'] as $weakPwd) {
            $this->postJson('/api/v1/auth/company/first-access/complete', [
                'cnpj' => '19.304.206/0001-33',
                'email' => 'contato@marenge.test',
                'token' => $sentToken,
                'password' => $weakPwd,
                'password_confirmation' => $weakPwd,
            ])->assertStatus(422)
                ->assertJsonValidationErrors(['password']);
        }

        // 5. Etapa 2: Código válido + senha forte cria conta local e emite token gioemp_
        $regRes = $this->postJson('/api/v1/auth/company/first-access/complete', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'contato@marenge.test',
            'token' => $sentToken,
            'password' => 'Segredo@123',
            'password_confirmation' => 'Segredo@123',
        ]);
        $regRes->assertStatus(201);
        $regRes->assertJsonPath('empresa.id_empresa', 75);
        $token1 = (string) $regRes->json('token');
        $this->assertStringStartsWith('gioemp_', $token1);

        // Reuso do código ou nova solicitação para o mesmo CNPJ já ativado é bloqueado (422)
        $this->postJson('/api/v1/auth/company/first-access/complete', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'contato@marenge.test',
            'token' => $sentToken,
            'password' => 'Segredo@123',
            'password_confirmation' => 'Segredo@123',
        ])->assertStatus(422);

        $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '19.304.206/0001-33',
            'email' => 'outro@marenge.test',
        ])->assertStatus(422);

        // 3. Bootstrap autenticado com Bearer gioemp_ resolve perfil empresa isolado e sem acesso ao Portal GIO
        $bootRes = $this->withHeader('Authorization', "Bearer {$token1}")
            ->getJson('/api/v1/chat/bootstrap');
        $bootRes->assertStatus(200)
            ->assertJsonPath('access.profile', 'empresa')
            ->assertJsonPath('access.source', 'company_login')
            ->assertJsonPath('access.simulation_enabled', false)
            ->assertJsonPath('access.empresa.id_empresa', 75)
            ->assertJsonCount(1, 'conversations')
            ->assertJsonPath('conversations.0.id', $convMareng->id)
            ->assertJsonPath('conversations.0.portal_obra_url', null);
        $this->assertSame(['empresas'], collect($bootRes->json('ecosystem_apps'))->pluck('slug')->all());

        // 4. Senha incorreta falha com 401; login por CNPJ e por e-mail funcionam com 200
        $this->postJson('/api/v1/auth/company/login', [
            'identifier' => '19.304.206/0001-33',
            'password' => 'senha-errada',
        ])->assertStatus(401);

        $loginByCnpj = $this->postJson('/api/v1/auth/company/login', [
            'identifier' => '19.304.206/0001-33',
            'password' => 'Segredo@123',
        ]);
        $loginByCnpj->assertStatus(200)
            ->assertJsonPath('empresa.id_empresa', 75);

        $loginByEmail = $this->postJson('/api/v1/auth/company/login', [
            'identifier' => 'contato@marenge.test',
            'password' => 'Segredo@123',
            'remember' => true,
        ]);
        $loginByEmail->assertStatus(200);
        $token2 = (string) $loginByEmail->json('token');

        // 5. Logout revoga o token -> chamadas seguintes com o token revogado retornam 401 (não caem em simulação Admin)
        $this->withHeader('Authorization', "Bearer {$token2}")
            ->postJson('/api/v1/auth/company/logout')
            ->assertStatus(200)
            ->assertJsonPath('logged_out', true);

        $this->withHeader('Authorization', "Bearer {$token2}")
            ->getJson('/api/v1/chat/bootstrap')
            ->assertStatus(401);
    }

    public function test_dashboard_interativo_e_filtros_por_topico_em_empresas_do_gio(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersSubfisco = ['X-GIO-Sim-Profile' => 'subfisco'];
        $headersAuditor = ['X-GIO-Sim-Profile' => 'auditor'];
        $headersFinancas = ['X-GIO-Sim-Profile' => 'financas'];
        $headersEmpresa = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        // 1. Perfis sem permissão (Empresa e Setor Finanças) recebem 403 no dashboard e no diretório
        foreach ([$headersEmpresa, $headersFinancas] as $blockedHeaders) {
            $this->withHeaders($blockedHeaders)
                ->getJson('/api/v1/gio/companies/dashboard')
                ->assertStatus(403);
            $this->withHeaders($blockedHeaders)
                ->getJson('/api/v1/gio/companies')
                ->assertStatus(403);
        }

        // Cria histórico real de atendimentos (1 ativo para empresa 75 e 1 concluído para empresa 52)
        Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição 05',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-95001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Pagamento concluído',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-95002',
            'current_sector' => 'financas',
            'status' => 'concluido',
            'conclusion_status' => 'concluido_sucesso',
        ]);

        // 2. Auditor e Admin veem todos os chats no dashboard; SUBFISCO vê apenas chats do seu setor ou encaminhados por ela
        $this->withHeaders($headersAuditor)
            ->getJson('/api/v1/gio/companies/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('kpis.chats_total', 2);

        $this->withHeaders($headersSubfisco)
            ->getJson('/api/v1/gio/companies/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('kpis.chats_total', 1);

        $dash = $this->withHeaders($headersAdmin)->getJson('/api/v1/gio/companies/dashboard');
        $dash->assertStatus(200)
            ->assertJsonStructure([
                'connected',
                'kpis' => [
                    'total_empresas',
                    'empresas_com_obras',
                    'empresas_com_contratos',
                    'empresas_com_chat',
                    'total_projetos',
                    'total_projetos_vinculados',
                    'total_contratos',
                    'total_municipios_ativos',
                    'total_municipios_rj',
                    'valor_estimado_total',
                    'chats_total',
                    'chats_ativos',
                    'chats_concluidos',
                    'chats_aguardando',
                ],
                'fases',
                'municipios',
                'top_empresas',
                'historico' => [
                    'por_setor',
                    'por_conclusao',
                    'recentes',
                ],
                'filter_options' => [
                    'municipios',
                    'fases',
                ],
            ])
            ->assertJsonPath('kpis.chats_total', 2)
            ->assertJsonPath('kpis.chats_ativos', 1)
            ->assertJsonPath('kpis.chats_concluidos', 1)
            ->assertJsonPath('kpis.empresas_com_chat', 2)
            ->assertJsonCount(2, 'historico.recentes');

        if (! $dash->json('connected') || (int) $dash->json('kpis.total_empresas') === 0) {
            return;
        }

        // 3. Filtros por tópico de Histórico no Chat (com, ativos, concluidos, sem)
        $comChat = $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?com_chat=com&per_page=50');
        $comChat->assertStatus(200);
        $idsComChat = collect($comChat->json('data'))->pluck('id_empresa')->sort()->values()->all();
        $this->assertSame([52, 75], $idsComChat);

        $chatAtivos = $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?com_chat=ativos&per_page=50');
        $chatAtivos->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_empresa', 75)
            ->assertJsonPath('data.0.atendimentos_ativos', 1);

        $chatConcluidos = $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?com_chat=concluidos&per_page=50');
        $chatConcluidos->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_empresa', 52)
            ->assertJsonPath('data.0.atendimentos_concluidos', 1);

        $semChat = $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?com_chat=sem&per_page=50');
        $semChat->assertStatus(200);
        $idsSemChat = collect($semChat->json('data'))->pluck('id_empresa')->all();
        $this->assertNotContains(75, $idsSemChat);
        $this->assertNotContains(52, $idsSemChat);

        // 3.1 Filtros por clique direto nos cards de Setor SEIOP e Fase de Conclusão do Chat
        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?setor_chat=financas&per_page=50')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_empresa', 52);

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?conclusao_chat=concluido_sucesso&per_page=50')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id_empresa', 52);

        $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?conclusao_chat=semi_concluido&per_page=50')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // 4. Filtros combinados por Projetos/Obras, Contratos e Ordenação alfabética
        $obrasContratos = $this->withHeaders($headersAdmin)
            ->getJson('/api/v1/gio/companies?com_obras=com&com_contratos=com&ordenar=nome_asc&per_page=15');
        $obrasContratos->assertStatus(200);
        $items = $obrasContratos->json('data', []);
        $this->assertNotEmpty($items);
        foreach ($items as $item) {
            $this->assertGreaterThan(0, (int) $item['total_obras']);
            $this->assertGreaterThan(0, (int) $item['total_contratos']);
        }

        // 5. Filtro por Fase da Obra e Município RJ usando opções reais do dashboard
        $firstFase = (string) ($dash->json('filter_options.fases.0') ?? '');
        if ($firstFase !== '') {
            $byFase = $this->withHeaders($headersAdmin)
                ->getJson('/api/v1/gio/companies?fase=' . urlencode($firstFase) . '&per_page=10');
            $byFase->assertStatus(200);
            foreach ($byFase->json('data', []) as $item) {
                $this->assertContains($firstFase, $item['fases'] ?? []);
            }
        }

        $firstMunicipio = (string) ($dash->json('filter_options.municipios.0') ?? '');
        if ($firstMunicipio !== '') {
            $byMun = $this->withHeaders($headersAdmin)
                ->getJson('/api/v1/gio/companies?municipio=' . urlencode($firstMunicipio) . '&per_page=10');
            $byMun->assertStatus(200);
            $this->assertNotEmpty($byMun->json('data', []));
            foreach ($byMun->json('data', []) as $item) {
                $this->assertContains($firstMunicipio, $item['municipios'] ?? []);
            }
        }
    }

    public function test_historico_de_chats_na_aba_de_chats_respeita_isolamento_de_empresa_e_setor(): void
    {
        $headersAdmin = ['X-GIO-Sim-Profile' => 'admin'];
        $headersFinancas = ['X-GIO-Sim-Profile' => 'financas'];
        $headersEmpresa75 = [
            'X-GIO-Sim-Profile' => 'empresa',
            'X-GIO-Sim-Empresa-Id' => '75',
        ];

        $convSubEmp75 = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Triagem inicial',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-96001',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
        ]);
        Message::create([
            'conversation_id' => $convSubEmp75->id,
            'user_id' => 999,
            'author_name' => 'MARENGE',
            'author_role' => 'Empresa Contratada',
            'content' => 'Aguardando resposta da SUBFISCO.',
        ]);

        Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'subtitle' => 'Medição Finanças',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-96002',
            'current_sector' => 'financas',
            'status' => 'encaminhado',
        ]);

        Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Pagamento parcial',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-96003',
            'current_sector' => 'financas',
            'status' => 'concluido',
            'conclusion_status' => 'semi_concluido',
        ]);

        // 1. Admin vê todos os 3 chats (2 ativos, 1 concluído, 1 aguardando, 2 empresas distintas)
        $adminHist = $this->withHeaders($headersAdmin)->getJson('/api/v1/chat/history-analytics');
        $adminHist->assertStatus(200)
            ->assertJsonPath('kpis.total', 3)
            ->assertJsonPath('kpis.ativos', 2)
            ->assertJsonPath('kpis.concluidos', 1)
            ->assertJsonPath('kpis.aguardando', 1)
            ->assertJsonPath('kpis.empresas_distintas', 2)
            ->assertJsonCount(3, 'recentes')
            ->assertJsonCount(5, 'por_setor');

        // 2. Setor Finanças vê SOMENTE os 2 chats da fila Finanças e apenas o setor financas em por_setor
        $finHist = $this->withHeaders($headersFinancas)->getJson('/api/v1/chat/history-analytics');
        $finHist->assertStatus(200)
            ->assertJsonPath('kpis.total', 2)
            ->assertJsonPath('kpis.ativos', 1)
            ->assertJsonPath('kpis.concluidos', 1)
            ->assertJsonCount(2, 'recentes')
            ->assertJsonCount(1, 'por_setor')
            ->assertJsonPath('por_setor.0.setor', 'financas');
        $finSemi = collect($finHist->json('por_conclusao'))->firstWhere('key', 'semi_concluido');
        $this->assertSame(1, $finSemi['total'] ?? null);

        // 3. Empresa 75 vê SOMENTE seus 2 próprios atendimentos (zero dados da empresa 52)
        $empHist = $this->withHeaders($headersEmpresa75)->getJson('/api/v1/chat/history-analytics');
        $empHist->assertStatus(200)
            ->assertJsonPath('kpis.total', 2)
            ->assertJsonPath('kpis.ativos', 2)
            ->assertJsonPath('kpis.concluidos', 0)
            ->assertJsonCount(2, 'recentes');
        foreach ($empHist->json('recentes', []) as $item) {
            $this->assertSame(75, $item['gio_empresa_id']);
        }

        // 4. Histórico dividido por modo: cria um chat excluído (lixeira) para validar separação ativos vs concluídos/excluídos
        $convExcluida = Conversation::create([
            'type' => 'direta',
            'title' => 'CONSTRUTORA AXIAL LTDA',
            'subtitle' => 'Chat na lixeira',
            'gio_empresa_id' => 33,
            'protocol' => 'EMP-2026-96004',
            'current_sector' => 'subfisco',
            'status' => 'concluido',
            'conclusion_status' => 'cancelado',
        ]);
        $convExcluida->delete();

        // 4a. mode=ativos (Aba Atendimento Online): traz SOMENTE os 2 chats ativos (zero concluídos e zero excluídos)
        $ativosHist = $this->withHeaders($headersAdmin)->getJson('/api/v1/chat/history-analytics?mode=ativos');
        $ativosHist->assertStatus(200)
            ->assertJsonPath('mode', 'ativos')
            ->assertJsonPath('kpis.total', 2)
            ->assertJsonPath('kpis.ativos', 2)
            ->assertJsonPath('kpis.concluidos', 0)
            ->assertJsonPath('kpis.excluidos', 0)
            ->assertJsonCount(2, 'recentes')
            ->assertJsonCount(0, 'por_conclusao');

        // 4b. mode=concluidos (Aba Chats Concluídos): Admin vê 1 concluído + 1 excluído (lixeira); Finanças vê apenas concluído (sem lixeira)
        $conclAdmin = $this->withHeaders($headersAdmin)->getJson('/api/v1/chat/history-analytics?mode=concluidos');
        $conclAdmin->assertStatus(200)
            ->assertJsonPath('mode', 'concluidos')
            ->assertJsonPath('kpis.total', 2)
            ->assertJsonPath('kpis.concluidos', 1)
            ->assertJsonPath('kpis.excluidos', 1)
            ->assertJsonCount(2, 'recentes');

        $conclFin = $this->withHeaders($headersFinancas)->getJson('/api/v1/chat/history-analytics?mode=concluidos');
        $conclFin->assertStatus(200)
            ->assertJsonPath('kpis.total', 1)
            ->assertJsonPath('kpis.concluidos', 1)
            ->assertJsonPath('kpis.excluidos', 0)
            ->assertJsonCount(1, 'recentes');
    }

    public function test_empresa_de_teste_configurada_em_homologacao_conclui_primeiro_acesso_com_codigo_e_isolamento(): void
    {
        Mail::fake();

        config()->set('services.gio.test_company', [
            'enabled' => true,
            'id' => 990001,
            'cnpj' => '11111111000111',
            'email' => 'homolog.teste@empresa.test',
            'name' => 'EMPRESA TESTE HOMOLOGACAO LTDA',
        ]);

        // 1. E-mail diferente do autorizado para o CNPJ de teste é rejeitado (422)
        $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '11.111.111/0001-11',
            'email' => 'outro@empresa.test',
        ])->assertStatus(422);
        Mail::assertNothingSent();

        // 2. CNPJ e e-mail de teste autorizados recebem código de 6 dígitos de giosuporte@obras.rj.gov.br
        $reqRes = $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '11.111.111/0001-11',
            'email' => 'homolog.teste@empresa.test',
        ]);
        $reqRes->assertStatus(200)
            ->assertJsonPath('sent', true)
            ->assertJsonPath('sender', 'giosuporte@obras.rj.gov.br')
            ->assertJsonPath('empresa.id_empresa', 990001);

        $sentToken = '';
        Mail::assertSent(CompanyFirstAccessTokenMail::class, function (CompanyFirstAccessTokenMail $mail) use (&$sentToken) {
            $sentToken = $mail->token;
            return $mail->hasTo('homolog.teste@empresa.test');
        });

        // 3. Conclui primeiro acesso com o código e cria sessão isolada
        $complete = $this->postJson('/api/v1/auth/company/first-access/complete', [
            'cnpj' => '11.111.111/0001-11',
            'email' => 'homolog.teste@empresa.test',
            'token' => $sentToken,
            'password' => 'Teste@1234',
            'password_confirmation' => 'Teste@1234',
        ]);
        $complete->assertStatus(201)
            ->assertJsonPath('empresa.id_empresa', 990001);

        $token = (string) $complete->json('token');
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/chat/bootstrap')
            ->assertStatus(200)
            ->assertJsonPath('access.profile', 'empresa')
            ->assertJsonPath('access.empresa.id_empresa', 990001)
            ->assertJsonCount(0, 'conversations');
    }

    public function test_esqueceu_sua_senha_envia_token_valida_e_altera_senha_revogando_sessoes(): void
    {
        Mail::fake();

        CompanyAccount::create([
            'gio_empresa_id' => 75,
            'cnpj_digits' => '19304206000133',
            'company_name' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
            'email' => 'financeiro@marenge.test',
            'password' => bcrypt('SenhaAntiga1'),
            'is_active' => true,
        ]);

        // Faz login inicial para gerar uma sessão ativa que deve ser revogada após a troca de senha
        $initialLogin = $this->postJson('/api/v1/auth/company/login', [
            'identifier' => 'financeiro@marenge.test',
            'password' => 'SenhaAntiga1',
        ]);
        $initialLogin->assertStatus(200);
        $oldSessionToken = (string) $initialLogin->json('token');
        $this->assertStringStartsWith('gioemp_', $oldSessionToken);

        // 1. Conta inexistente é rejeitada (422) e não dispara e-mail
        $this->postJson('/api/v1/auth/company/forgot-password/request-token', [
            'identifier' => 'naoexiste@empresa.test',
        ])->assertStatus(422);
        Mail::assertNothingSent();

        // 2. Solicitação por CNPJ envia e-mail oficial de giosuporte@obras.rj.gov.br para o e-mail corporativo já cadastrado
        $reqRes = $this->postJson('/api/v1/auth/company/forgot-password/request-token', [
            'identifier' => '19.304.206/0001-33',
        ]);
        $reqRes->assertStatus(200)
            ->assertJsonPath('sent', true)
            ->assertJsonPath('sender', 'giosuporte@obras.rj.gov.br')
            ->assertJsonPath('email_masked', 'fi***ro@marenge.test')
            ->assertJsonPath('empresa.id_empresa', 75);

        $resetToken = '';
        Mail::assertSent(CompanyPasswordResetTokenMail::class, function (CompanyPasswordResetTokenMail $mail) use (&$resetToken) {
            $resetToken = $mail->token;
            $envelope = $mail->envelope();
            $this->assertSame('giosuporte@obras.rj.gov.br', $envelope->from?->address);
            $this->assertMatchesRegularExpression('/^\d{6}$/', $mail->token);

            return $mail->hasTo('financeiro@marenge.test');
        });
        $this->assertNotSame('', $resetToken);

        // 3. Código incorreto é rejeitado na Etapa 2 (422)
        $wrongCode = $resetToken === '000000' ? '111111' : '000000';
        $this->postJson('/api/v1/auth/company/forgot-password/verify-token', [
            'identifier' => '19.304.206/0001-33',
            'token' => $wrongCode,
        ])->assertStatus(422);

        // Alteração direta com ticket inválido é bloqueada (422)
        $this->postJson('/api/v1/auth/company/forgot-password/reset', [
            'reset_ticket' => 'giorst_invalido_123456',
            'password' => 'Nova@Senha99',
            'password_confirmation' => 'Nova@Senha99',
        ])->assertStatus(422);

        // 4. Etapa 2: Código válido confirma o token e emite reset_ticket temporário de uso único
        $verifyRes = $this->postJson('/api/v1/auth/company/forgot-password/verify-token', [
            'identifier' => '19.304.206/0001-33',
            'token' => $resetToken,
        ]);
        $verifyRes->assertStatus(200)
            ->assertJsonPath('verified', true)
            ->assertJsonPath('empresa.id_empresa', 75);
        $resetTicket = (string) $verifyRes->json('reset_ticket');
        $this->assertStringStartsWith('giorst_', $resetTicket);

        // Reuso do mesmo código de 6 dígitos na etapa de verificação é bloqueado (422)
        $this->postJson('/api/v1/auth/company/forgot-password/verify-token', [
            'identifier' => '19.304.206/0001-33',
            'token' => $resetToken,
        ])->assertStatus(422);

        // 5. Etapa 3: Senhas fora do padrão forte (incl. sem caractere especial) são rejeitadas (422) sem consumir o reset_ticket
        foreach (['Ab@1234', 'novasenha@1', 'NOVASENHA@1', 'Nova@SenhaA', 'NovaSenha99'] as $weakPwd) {
            $this->postJson('/api/v1/auth/company/forgot-password/reset', [
                'reset_ticket' => $resetTicket,
                'password' => $weakPwd,
                'password_confirmation' => $weakPwd,
            ])->assertStatus(422)
                ->assertJsonValidationErrors(['password']);
        }

        // 6. Etapa 3: Senha forte válida conclui a alteração e revoga sessões anteriores
        $this->postJson('/api/v1/auth/company/forgot-password/reset', [
            'reset_ticket' => $resetTicket,
            'password' => 'Nova@Senha99',
            'password_confirmation' => 'Nova@Senha99',
        ])->assertStatus(200)
            ->assertJsonPath('reset', true)
            ->assertJsonPath('empresa.id_empresa', 75);

        // Ticket não pode ser reutilizado (422)
        $this->postJson('/api/v1/auth/company/forgot-password/reset', [
            'reset_ticket' => $resetTicket,
            'password' => 'Outra@Senha88',
            'password_confirmation' => 'Outra@Senha88',
        ])->assertStatus(422);

        // Sessão antiga foi revogada (401)
        $this->withHeader('Authorization', "Bearer {$oldSessionToken}")
            ->getJson('/api/v1/chat/bootstrap')
            ->assertStatus(401);

        // Senha antiga falha (401) e nova senha autentica com sucesso (200)
        $this->postJson('/api/v1/auth/company/login', [
            'identifier' => 'financeiro@marenge.test',
            'password' => 'SenhaAntiga1',
        ])->assertStatus(401);

        $this->postJson('/api/v1/auth/company/login', [
            'identifier' => 'financeiro@marenge.test',
            'password' => 'Nova@Senha99',
        ])->assertStatus(200)
            ->assertJsonPath('empresa.id_empresa', 75);
    }

    public function test_isolamento_bidirecional_subfisco_e_outros_setores_com_historico_de_encaminhados(): void
    {
        $headersSubfisco = ['X-GIO-Sim-Profile' => 'subfisco'];
        $headersFinancas = ['X-GIO-Sim-Profile' => 'financas'];
        $headersProjetos = ['X-GIO-Sim-Profile' => 'projetos'];

        // 1. Conversa ativa na SUBFISCO
        $convSubfisco = Conversation::create([
            'type' => 'obra',
            'title' => 'MARENGE ENGENHARIA',
            'subtitle' => 'Triagem SUBFISCO',
            'gio_empresa_id' => 75,
            'protocol' => 'EMP-2026-99101',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'forwarding_history' => [],
        ]);

        // 2. Conversa pertencente diretamente a Finanças (NUNCA encaminhada pela SUBFISCO)
        $convFinancasDireta = Conversation::create([
            'type' => 'obra',
            'title' => 'ENEX CONSTRUÇÕES LTDA',
            'subtitle' => 'Empenho exclusivo Finanças',
            'gio_empresa_id' => 52,
            'protocol' => 'EMP-2026-99102',
            'current_sector' => 'financas',
            'status' => 'encaminhado',
            'forwarding_history' => [],
        ]);

        // 3. Conversa aberta na SUBFISCO e encaminhada pela SUBFISCO para Finanças
        $convEncaminhada = Conversation::create([
            'type' => 'obra',
            'title' => 'CONSTRUTORA AXIAL LTDA',
            'subtitle' => 'Medição 08',
            'gio_empresa_id' => 33,
            'protocol' => 'EMP-2026-99103',
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'forwarding_history' => [],
        ]);

        $this->withHeaders($headersSubfisco)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/forward", [
                'target_sector' => 'financas',
                'reason' => 'Conferência financeira no SIAFE.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('conversation.current_sector', 'financas')
            ->assertJsonPath('conversation.forwarded_out_history', true)
            ->assertJsonPath('conversation.read_only_for_viewer', true);

        // SUBFISCO: na fila ativa (Conversas) vê APENAS o chat da SUBFISCO (nem o direto de Finanças nem o encaminhado)
        $subBoot = $this->withHeaders($headersSubfisco)->getJson('/api/v1/chat/bootstrap');
        $subBoot->assertStatus(200)
            ->assertJsonPath('access.allowed_sectors', ['subfisco'])
            ->assertJsonPath('access.permissions.can_view_all_conversations', false)
            ->assertJsonPath('access.permissions.can_view_forwarded_history', true)
            ->assertJsonCount(1, 'conversations')
            ->assertJsonPath('conversations.0.id', $convSubfisco->id)
            ->assertJsonPath('counts.todos', 1)
            ->assertJsonPath('counts.subfisco', 1)
            ->assertJsonPath('counts.financas', 0)
            ->assertJsonPath('counts.encaminhados_historico', 1);

        // SUBFISCO tentando filtrar ?setor=financas na fila ativa recebe lista vazia
        $this->withHeaders($headersSubfisco)
            ->getJson('/api/v1/chat/conversations?setor=financas')
            ->assertStatus(200)
            ->assertJsonCount(0, 'conversations');

        // SUBFISCO NÃO acessa conversa de Finanças que não foi encaminhada pela SUBFISCO (403)
        $this->withHeaders($headersSubfisco)
            ->getJson("/api/v1/chat/conversations/{$convFinancasDireta->id}")
            ->assertStatus(403);

        // SUBFISCO: no Histórico Geral vê APENAS o setor logado (subfisco);
        // conversas encaminhadas para outros setores aparecem exclusivamente na aba/lista `encaminhadas` (somente leitura)
        $subHistory = $this->withHeaders($headersSubfisco)->getJson('/api/v1/chat/history-analytics?mode=todos');
        $subHistory->assertStatus(200)
            ->assertJsonPath('kpis.total', 1)
            ->assertJsonPath('kpis.encaminhadas_total', 1)
            ->assertJsonPath('kpis.encaminhados_outros_setores', 1)
            ->assertJsonCount(1, 'por_setor')
            ->assertJsonPath('por_setor.0.setor', 'subfisco');
        $historyIds = collect($subHistory->json('recentes'))->pluck('id')->all();
        $this->assertSame([$convSubfisco->id], $historyIds);

        $forwardedIds = collect($subHistory->json('encaminhadas'))->pluck('id')->all();
        $this->assertSame([$convEncaminhada->id], $forwardedIds);

        $forwardedEntry = collect($subHistory->json('encaminhadas'))->firstWhere('id', $convEncaminhada->id);
        $this->assertTrue($forwardedEntry['forwarded_out_history']);
        $this->assertTrue($forwardedEntry['read_only_for_viewer']);

        // SUBFISCO pode abrir a conversa encaminhada para consultar o histórico (200 somente leitura)...
        $this->withHeaders($headersSubfisco)
            ->getJson("/api/v1/chat/conversations/{$convEncaminhada->id}")
            ->assertStatus(200)
            ->assertJsonPath('conversation.forwarded_out_history', true)
            ->assertJsonPath('conversation.read_only_for_viewer', true);

        // ...mas NÃO pode responder, encaminhar novamente nem concluir (403)
        $this->withHeaders($headersSubfisco)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/messages", [
                'content' => 'Tentativa indevida após encaminhamento.',
            ])
            ->assertStatus(403);
        $this->withHeaders($headersSubfisco)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/forward", [
                'target_sector' => 'projetos',
                'reason' => 'Tentativa de reencaminhar fora do setor.',
            ])
            ->assertStatus(403);
        $this->withHeaders($headersSubfisco)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/close", [
                'resolution_notes' => 'Tentativa de concluir fora do setor.',
            ])
            ->assertStatus(403);

        // VICE-VERSA — Finanças vê apenas os 2 chats de Finanças e NÃO acessa o chat da SUBFISCO (403)
        $finBoot = $this->withHeaders($headersFinancas)->getJson('/api/v1/chat/bootstrap');
        $finBoot->assertStatus(200)
            ->assertJsonCount(2, 'conversations')
            ->assertJsonPath('counts.subfisco', 0)
            ->assertJsonPath('counts.financas', 2);

        $this->withHeaders($headersFinancas)
            ->getJson("/api/v1/chat/conversations/{$convSubfisco->id}")
            ->assertStatus(403);

        // Finanças pode operar normalmente na conversa recebida da SUBFISCO
        $this->withHeaders($headersFinancas)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/messages", [
                'content' => 'Recebido no setor de Finanças para análise.',
            ])
            ->assertStatus(201);

        // Projetos não acessa nenhuma conversa de SUBFISCO nem de Finanças (403)
        $this->withHeaders($headersProjetos)
            ->getJson('/api/v1/chat/bootstrap')
            ->assertStatus(200)
            ->assertJsonCount(0, 'conversations');
        $this->withHeaders($headersProjetos)
            ->getJson("/api/v1/chat/conversations/{$convSubfisco->id}")
            ->assertStatus(403);
        $this->withHeaders($headersProjetos)
            ->getJson("/api/v1/chat/conversations/{$convEncaminhada->id}")
            ->assertStatus(403);

        // Simetria: Finanças encaminha a conversa para Projetos -> sai da fila ativa de Finanças,
        // aparece em "encaminhadas" no histórico de Finanças (somente leitura) e passa a ser operada por Projetos
        $this->withHeaders($headersFinancas)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/forward", [
                'target_sector' => 'projetos',
                'reason' => 'Validação de cronograma na SUBPROJ.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('conversation.current_sector', 'projetos')
            ->assertJsonPath('conversation.forwarded_out_history', true)
            ->assertJsonPath('conversation.read_only_for_viewer', true);

        $finHist = $this->withHeaders($headersFinancas)->getJson('/api/v1/chat/history-analytics?mode=todos');
        $finHist->assertStatus(200)
            ->assertJsonPath('kpis.total', 1)
            ->assertJsonCount(1, 'por_setor')
            ->assertJsonPath('por_setor.0.setor', 'financas')
            ->assertJsonCount(1, 'recentes')
            ->assertJsonPath('recentes.0.id', $convFinancasDireta->id)
            ->assertJsonPath('kpis.encaminhadas_total', 1)
            ->assertJsonPath('kpis.encaminhados_outros_setores', 1)
            ->assertJsonCount(1, 'encaminhadas')
            ->assertJsonPath('encaminhadas.0.id', $convEncaminhada->id)
            ->assertJsonPath('encaminhadas.0.forwarded_out_history', true)
            ->assertJsonPath('encaminhadas.0.read_only_for_viewer', true);

        // Finanças não pode mais responder após encaminhar para Projetos (403)
        $this->withHeaders($headersFinancas)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/messages", [
                'content' => 'Tentativa de Finanças após encaminhar para Projetos.',
            ])
            ->assertStatus(403);

        // Projetos agora vê e opera na conversa recebida (mas continua bloqueado na conversa da SUBFISCO)
        $this->withHeaders($headersProjetos)
            ->postJson("/api/v1/chat/conversations/{$convEncaminhada->id}/messages", [
                'content' => 'Cronograma validado pela equipe de Projetos.',
            ])
            ->assertStatus(201);
        $this->withHeaders($headersProjetos)
            ->getJson("/api/v1/chat/conversations/{$convSubfisco->id}")
            ->assertStatus(403);
    }

    public function test_zimbra_soap_envio_boas_vindas_e_fila_de_reenvio_nao_bloqueante(): void
    {
        Cache::flush();

        config()->set('services.zimbra', [
            'soap_url' => 'https://mail.obras.rj.gov.br/service/soap',
            'user' => 'giosuporte@obras.rj.gov.br',
            'password' => 'segredo-zimbra-teste',
            'ca_bundle' => '',
            'timeout' => 15,
            'token_ttl_seconds' => 1800,
            'app_login_url' => 'https://empresas.obras.rj.gov.br/login',
        ]);

        // 1. Zimbra SOAP AuthRequest + SendMsgRequest com sucesso e reuso do authToken em cache
        //    + 2. SOAP Fault de senha errada
        //    + 3. Zimbra fora do ar na criação da conta
        //    + 4. Reenvio com sucesso via `gio:process-email-queue`
        Http::fake([
            'https://mail.obras.rj.gov.br/service/soap' => Http::sequence()
                // Passo 1: 1 AuthRequest + 2 SendMsgRequest (token reutilizado do cache)
                ->push([
                    'Body' => [
                        'AuthResponse' => [
                            'authToken' => [['_content' => 'ZIMBRA_TOKEN_ABC123']],
                        ],
                    ],
                ], 200)
                ->push([
                    'Body' => [
                        'SendMsgResponse' => ['m' => [['id' => '1001']]],
                    ],
                ], 200)
                ->push([
                    'Body' => [
                        'SendMsgResponse' => ['m' => [['id' => '1002']]],
                    ],
                ], 200)
                // Passo 2: SOAP Fault de senha incorreta
                ->push([
                    'Body' => [
                        'Fault' => [
                            'Reason' => ['Text' => 'authentication failed for [giosuporte@obras.rj.gov.br]'],
                            'Detail' => ['Error' => ['Code' => 'account.AUTH_FAILED']],
                        ],
                    ],
                ], 500)
                // Passo 3: Zimbra indisponível durante ativação de conta (não bloqueia 201)
                ->push([
                    'Body' => [
                        'Fault' => [
                            'Reason' => ['Text' => 'service temporarily unavailable'],
                        ],
                    ],
                ], 503)
                // Passo 4: Zimbra retorna ao ar -> AuthRequest + SendMsgRequest no reprocessamento da fila
                ->push([
                    'Body' => [
                        'AuthResponse' => [
                            'authToken' => [['_content' => 'ZIMBRA_RETRY_TOKEN']],
                        ],
                    ],
                ], 200)
                ->push([
                    'Body' => [
                        'SendMsgResponse' => ['m' => [['id' => '2001']]],
                    ],
                ], 200),
        ]);

        /** @var ZimbraSoapMailer $zimbra */
        $zimbra = app(ZimbraSoapMailer::class);
        $zimbra->sendMessage(
            to: ['destino@empresa.test'],
            subject: 'Teste Zimbra SOAP',
            textBody: 'Texto simples',
            htmlBody: '<p>Texto <strong>HTML</strong></p>',
        );
        $zimbra->sendMessage(
            to: ['destino2@empresa.test'],
            subject: 'Segundo envio reutilizando token',
            textBody: 'Texto 2',
        );

        // 3 requisições no total: 1 AuthRequest + 2 SendMsgRequest (token reutilizado do cache)
        Http::assertSentCount(3);

        // 2. SOAP Fault de senha errada levanta RuntimeException com a mensagem do Fault
        Cache::flush();

        try {
            $zimbra->authenticate(true);
            $this->fail('Era esperada RuntimeException para SOAP Fault.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('authentication failed', $e->getMessage());
            $this->assertStringContainsString('account.AUTH_FAILED', $e->getMessage());
        }

        // 3. Falha no Zimbra ao enviar boas-vindas NÃO impede criação da conta (201) e grava em fila_emails para reenvio
        Cache::flush();
        config()->set('services.gio.test_company', [
            'enabled' => true,
            'id' => 990002,
            'cnpj' => '22222222000122',
            'email' => 'zimbra.teste@empresa.test',
            'name' => 'EMPRESA ZIMBRA TESTE LTDA',
        ]);

        config()->set('app.debug', true);
        config()->set('mail.default', 'array');

        $req = $this->postJson('/api/v1/auth/company/first-access/request-token', [
            'cnpj' => '22.222.222/0001-22',
            'email' => 'zimbra.teste@empresa.test',
        ]);
        $req->assertStatus(200);
        $sentToken = (string) $req->json('dev_token');
        $this->assertMatchesRegularExpression('/^\d{6}$/', $sentToken);

        // Ativa o mailer real 'zimbra' apontando para o passo 3 da sequência (Zimbra fora do ar)
        config()->set('mail.default', 'zimbra');
        Mail::purge('zimbra');

        $complete = $this->postJson('/api/v1/auth/company/first-access/complete', [
            'cnpj' => '22.222.222/0001-22',
            'email' => 'zimbra.teste@empresa.test',
            'token' => $sentToken,
            'password' => 'Zimbra@2026',
            'password_confirmation' => 'Zimbra@2026',
        ]);
        // Mesmo com o Zimbra fora do ar, o cadastro retorna 201 Created!
        $complete->assertStatus(201)
            ->assertJsonPath('empresa.id_empresa', 990002);

        $queued = EmailQueueItem::where('destinatario', 'zimbra.teste@empresa.test')->first();
        $this->assertNotNull($queued);
        $this->assertSame('boas_vindas_empresa', $queued->tipo);
        $this->assertSame(EmailQueueItem::STATUS_PENDENTE, $queued->status);
        $this->assertSame(1, $queued->tentativas);
        $this->assertStringContainsString('service temporarily unavailable', (string) $queued->ultimo_erro);
        $this->assertStringNotContainsString('Zimbra@2026', (string) $queued->texto);
        $this->assertStringNotContainsString('Zimbra@2026', (string) $queued->html);

        // 4. Quando o Zimbra volta ao ar, o comando `gio:process-email-queue` reenvia com sucesso e marca como `enviado`
        $queued->forceFill(['proxima_tentativa_em' => now()->subMinute()])->save();
        Cache::flush();

        $this->artisan('gio:process-email-queue')->assertExitCode(0);

        $queued->refresh();
        $this->assertSame(EmailQueueItem::STATUS_ENVIADO, $queued->status);
        $this->assertSame(2, $queued->tentativas);
        $this->assertNull($queued->ultimo_erro);
        $this->assertNotNull($queued->enviado_em);
    }
}
