<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds scenario-level decision tracking (accuracy & latency across all 4 tiers)
 * and scenario_id tagging on ui_events and insight_feedback.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('study_decisions', function (Blueprint $t) {
            $t->id();
            $t->string('participant_code', 20)->index();
            $t->unsignedTinyInteger('tier');
            $t->string('scenario_id', 40)->index();
            $t->string('device_id', 40)->nullable();
            $t->string('selected_action', 40);
            $t->string('expected_action', 40);
            $t->boolean('is_correct')->default(false);
            $t->unsignedTinyInteger('confidence')->nullable(); // 1..7 self-rated decision confidence
            $t->unsignedInteger('latency_ms')->nullable();
            $t->unsignedInteger('ts_unix')->index();
            $t->timestamps();
            $t->unique(['participant_code', 'tier', 'scenario_id']);
        });

        Schema::table('ui_events', function (Blueprint $t) {
            $t->string('scenario_id', 40)->nullable()->after('tier')->index();
        });

        Schema::table('insight_feedback', function (Blueprint $t) {
            $t->string('scenario_id', 40)->nullable()->after('tier')->index();
        });
    }

    public function down(): void
    {
        Schema::table('insight_feedback', function (Blueprint $t) {
            $t->dropColumn('scenario_id');
        });
        Schema::table('ui_events', function (Blueprint $t) {
            $t->dropColumn('scenario_id');
        });
        Schema::dropIfExists('study_decisions');
    }
};
