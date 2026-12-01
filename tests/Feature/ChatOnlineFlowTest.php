<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChatOnlineFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_spa_react_gio_empresas_renderiza_com_sucesso(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
        $response->assertSee('GIO Empresas | Portal de Atendimento — SEIOP', false);
        $response->assertSee('<div id="root"', false);
    }

    public function test_api_bootstrap_retorna_estrutura_ecossistema_e_setores_gio(): void
    {
        $response = $this->getJson('/api/v1/chat/bootstrap');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'conversations',
            'counts' => ['todos', 'subfisco', 'financas', 'projetos', 'juridico', 'protocolo'],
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

        $response = $this->postJson('/api/v1/chat/company-intake', $payload);

        $response->assertStatus(201);
        $response->assertJsonPath('conversation.title', 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA');
        $response->assertJsonPath('conversation.gio_empresa_id', 75);
        $response->assertJsonPath('conversation.obra_id', 375);
        $response->assertJsonPath('conversation.cnpj', '19.304.206/0001-33');
        $response->assertJsonPath('conversation.current_sector', 'subfisco');
        $response->assertJsonPath('conversation.status', 'triagem_subfisco');

        $conversation = Conversation::first();
        $this->assertNotNull($conversation);
        $this->assertStringStartsWith('EMP-', (string) $conversation->protocol);

        $messages = Message::where('conversation_id', $conversation->id)->oldest()->get();
        $this->assertCount(2, $messages);
        $this->assertEquals('GIO Empresas — Sistema de Atendimento', $messages[0]->author_name);
        $this->assertEquals('Solicito confirmação do ateste da medição da obra de contenção de encosta.', $messages[1]->content);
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
        $msgRes = $this->postJson("/api/v1/chat/conversations/{$conv->id}/messages", [
            'content' => 'Recebemos o pedido de medição. Encaminhando ao setor competente.',
            'as_company' => false,
        ]);
        $msgRes->assertStatus(201);
        $msgRes->assertJsonPath('message.author_name', 'Atendente (SUBFISCO)');

        // 2. SUBFISCO encaminha para Finanças
        $fwdRes = $this->postJson("/api/v1/chat/conversations/{$conv->id}/forward", [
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
        $closeRes = $this->postJson("/api/v1/chat/conversations/{$conv->id}/close", [
            'resolution_notes' => 'Pagamento liquidado no SIAFE.',
        ]);
        $closeRes->assertStatus(200);
        $closeRes->assertJsonPath('conversation.status', 'concluido');
    }

    public function test_endpoint_empresas_e_obras_gio_respondem_com_estrutura_paginada(): void
    {
        $empRes = $this->getJson('/api/v1/gio/companies');
        $empRes->assertStatus(200);
        $empRes->assertJsonStructure(['data', 'total', 'page', 'per_page', 'last_page', 'connected']);

        $projRes = $this->getJson('/api/v1/gio/projects');
        $projRes->assertStatus(200);
        $projRes->assertJsonStructure(['data', 'total', 'page', 'per_page', 'last_page', 'connected']);
    }
}
