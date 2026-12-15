<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('fila_emails')) {
            Schema::create('fila_emails', function (Blueprint $table) {
                $table->id();
                $table->string('tipo', 60)->index();
                $table->string('destinatario', 190)->index();
                $table->string('assunto', 255);
                $table->text('texto');
                $table->longText('html')->nullable();
                $table->string('status', 20)->default('pendente')->index(); // pendente | enviado | falhou
                $table->unsignedTinyInteger('tentativas')->default(0);
                $table->unsignedTinyInteger('max_tentativas')->default(3);
                $table->text('ultimo_erro')->nullable();
                $table->timestamp('proxima_tentativa_em')->nullable()->index();
                $table->timestamp('enviado_em')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('fila_emails');
    }
};
