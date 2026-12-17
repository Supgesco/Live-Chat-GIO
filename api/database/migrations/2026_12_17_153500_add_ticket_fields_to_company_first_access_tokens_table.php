<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('company_first_access_tokens', function (Blueprint $table) {
            $table->timestamp('verified_at')->nullable()->after('attempts');
            $table->string('activation_ticket_hash', 64)->nullable()->index()->after('verified_at');
            $table->timestamp('ticket_expires_at')->nullable()->after('activation_ticket_hash');
        });
    }

    public function down(): void
    {
        Schema::table('company_first_access_tokens', function (Blueprint $table) {
            $table->dropIndex(['activation_ticket_hash']);
            $table->dropColumn(['verified_at', 'activation_ticket_hash', 'ticket_expires_at']);
        });
    }
};
