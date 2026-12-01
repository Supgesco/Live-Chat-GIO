<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->string('type')->default('direta'); // obra, direta, geral
            $table->string('title');
            $table->string('subtitle')->nullable();
            $table->text('description')->nullable();
            $table->string('protocol')->nullable()->unique();
            $table->string('current_sector')->default('subfisco'); // subfisco, financas, fiscalizacao, projetos, juridico, protocolo
            $table->string('status')->default('triagem_subfisco'); // triagem_subfisco, encaminhado, em_atendimento, finalizado
            $table->unsignedBigInteger('obra_id')->nullable();
            $table->string('processo_sei')->nullable();
            $table->string('municipio')->nullable();
            $table->json('forwarding_history')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('conversation_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->string('role')->default('member'); // admin, member
            $table->timestamp('last_read_at')->nullable();
            $table->timestamps();

            $table->unique(['conversation_id', 'user_id']);
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->string('author_name');
            $table->string('author_role')->nullable();
            $table->text('content');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('message_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_id')->constrained('messages')->cascadeOnDelete();
            $table->string('file_name');
            $table->string('file_type'); // pdf, imagem, documento
            $table->string('file_size');
            $table->string('file_path');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('message_attachments');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversation_participants');
        Schema::dropIfExists('conversations');
    }
};
