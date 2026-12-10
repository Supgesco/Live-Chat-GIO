<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('company_accounts')) {
            Schema::create('company_accounts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('gio_empresa_id')->unique();
                $table->string('cnpj_digits', 14)->unique();
                $table->string('company_name', 255);
                $table->string('email', 190)->unique();
                $table->string('contact_name', 150)->nullable();
                $table->string('password', 255);
                $table->boolean('is_active')->default(true);
                $table->timestamp('last_login_at')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('company_sessions')) {
            Schema::create('company_sessions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('company_account_id')
                    ->constrained('company_accounts')
                    ->cascadeOnDelete();
                $table->string('token_hash', 64)->unique();
                $table->timestamp('expires_at')->nullable()->index();
                $table->timestamp('last_used_at')->nullable();
                $table->string('ip_address', 45)->nullable();
                $table->string('user_agent', 255)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('company_sessions');
        Schema::dropIfExists('company_accounts');
    }
};
