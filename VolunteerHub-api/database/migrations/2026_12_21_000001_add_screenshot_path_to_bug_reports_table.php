<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('bug_reports', 'screenshot_path')) {
            Schema::table('bug_reports', function (Blueprint $table) {
                $table->string('screenshot_path')->nullable()->after('page_url');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('bug_reports', 'screenshot_path')) {
            Schema::table('bug_reports', function (Blueprint $table) {
                $table->dropColumn('screenshot_path');
            });
        }
    }
};
