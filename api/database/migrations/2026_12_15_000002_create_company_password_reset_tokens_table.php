<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('company_password_reset_tokens')) {
            Schema::create('company_password_reset_tokens', function (Blueprint $table) {
                $table->id();
                $table->foreignId('company_account_id')
                    ->constrained('company_accounts')
                    ->cascadeOnDelete();
                $table->string('cnpj_digits', 14)->index();
                $table->string('email', 190)->index();
                $table->string('token_hash', 64);
                $table->unsignedTinyInteger('attempts')->default(0);
                $table->timestamp('expires_at')->index();
                $table->timestamp('verified_at')->nullable();
                $table->string('reset_ticket_hash', 64)->nullable()->unique();
                $table->timestamp('reset_ticket_expires_at')->nullable();
                $table->timestamp('used_at')->nullable()->index();
                $table->string('ip_address', 45)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('company_password_reset_tokens');
    }
};
