<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conversations', function (Blueprint $table) {
            if (!Schema::hasColumn('conversations', 'gio_empresa_id')) {
                $table->unsignedBigInteger('gio_empresa_id')->nullable()->index()->after('obra_id');
            }
            if (!Schema::hasColumn('conversations', 'cnpj')) {
                $table->string('cnpj', 30)->nullable()->after('gio_empresa_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('conversations', function (Blueprint $table) {
            $table->dropColumn(['gio_empresa_id', 'cnpj']);
        });
    }
};
