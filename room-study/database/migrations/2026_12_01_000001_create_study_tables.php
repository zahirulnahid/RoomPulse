<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * HCI study instrumentation:
 *  - participants are assigned a counter-balanced order of the 4 interface tiers
 *  - every UI interaction is logged (ui_events)
 *  - participants rate insights (insight_feedback) -> calibrated-trust / accuracy measures
 *  - questionnaires (SUS, trust, understanding) per tier
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('study_participants', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();             // pseudonymous, e.g. P07
            $t->json('tier_order');                      // e.g. [2,3,1,4]
            $t->unsignedTinyInteger('current_step')->default(0);
            $t->string('language', 2)->default('en');    // en | bn
            $t->string('group', 40)->nullable();         // e.g. student, staff, facility manager
            $t->string('notes', 500)->nullable();
            $t->boolean('consent')->default(false);
            $t->timestamp('started_at')->nullable();
            $t->timestamp('completed_at')->nullable();
            $t->timestamps();
        });

        Schema::create('ui_events', function (Blueprint $t) {
            $t->id();
            $t->string('participant_code', 20)->nullable()->index();
            $t->foreignId('user_id')->nullable();
            $t->unsignedTinyInteger('tier')->nullable();
            $t->string('event', 40);                     // view, tier_start, explain_open, feedback, ...
            $t->string('target', 80)->nullable();
            $t->json('payload')->nullable();
            $t->unsignedBigInteger('client_ms')->nullable();   // browser timestamp (ms)
            $t->unsignedInteger('ts_unix')->index();
        });

        Schema::create('insight_feedback', function (Blueprint $t) {
            $t->id();
            $t->string('participant_code', 20)->nullable()->index();
            $t->foreignId('user_id')->nullable();
            $t->string('device_id', 40);
            $t->string('insight_code', 40);
            $t->string('severity', 10)->nullable();
            $t->decimal('confidence', 4, 2)->nullable();
            $t->string('verdict', 12);                    // correct | wrong | normal
            $t->unsignedTinyInteger('tier')->nullable();
            $t->string('comment', 500)->nullable();
            $t->json('snapshot')->nullable();             // what the system showed at that moment
            $t->unsignedInteger('ts_unix')->index();
            $t->timestamps();
        });

        Schema::create('questionnaire_responses', function (Blueprint $t) {
            $t->id();
            $t->string('participant_code', 20)->index();
            $t->unsignedTinyInteger('tier');
            $t->string('instrument', 20);                 // sus | trust | understanding
            $t->json('answers');
            $t->decimal('score', 6, 2)->nullable();
            $t->unsignedInteger('seconds_on_tier')->nullable();
            $t->timestamps();
            $t->unique(['participant_code', 'tier', 'instrument']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('questionnaire_responses');
        Schema::dropIfExists('insight_feedback');
        Schema::dropIfExists('ui_events');
        Schema::dropIfExists('study_participants');
    }
};
