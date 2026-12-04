<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conversation_participants', function (Blueprint $table) {
            if (!Schema::hasColumn('conversation_participants', 'last_read_message_id')) {
                $table->unsignedBigInteger('last_read_message_id')->nullable()->after('last_read_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('conversation_participants', function (Blueprint $table) {
            if (Schema::hasColumn('conversation_participants', 'last_read_message_id')) {
                $table->dropColumn('last_read_message_id');
            }
        });
    }
};
