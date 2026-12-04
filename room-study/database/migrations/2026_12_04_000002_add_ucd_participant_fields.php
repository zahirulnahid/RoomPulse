<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds participant demographic/user-type fields (for sampling reporting) and
 * post-study qualitative interview responses to study_participants.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('study_participants', function (Blueprint $t) {
            $t->string('age_group', 20)->nullable()->after('group');
            $t->string('tech_level', 20)->nullable()->after('age_group'); // novice | occasional | expert
            $t->string('living_context', 40)->nullable()->after('tech_level');
            $t->json('qualitative_feedback')->nullable()->after('notes');
        });
    }

    public function down(): void
    {
        Schema::table('study_participants', function (Blueprint $t) {
            $t->dropColumn(['age_group', 'tech_level', 'living_context', 'qualitative_feedback']);
        });
    }
};
