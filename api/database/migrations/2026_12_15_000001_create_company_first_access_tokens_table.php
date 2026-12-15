<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('company_first_access_tokens')) {
            Schema::create('company_first_access_tokens', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('gio_empresa_id')->index();
                $table->string('cnpj_digits', 14)->index();
                $table->string('company_name', 255);
                $table->string('email', 190)->index();
                $table->string('token_hash', 64);
                $table->unsignedTinyInteger('attempts')->default(0);
                $table->timestamp('expires_at')->index();
                $table->timestamp('used_at')->nullable()->index();
                $table->string('ip_address', 45)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('company_first_access_tokens');
    }
};
