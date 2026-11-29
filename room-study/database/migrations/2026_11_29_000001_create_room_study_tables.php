<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('devices', function (Blueprint $t) {
            $t->string('device_id', 40)->primary();
            $t->string('name', 80)->nullable();
            $t->string('room', 80)->nullable();
            $t->string('mac', 17)->nullable();
            $t->string('mac_hash', 12)->nullable()->index();
            $t->string('fw', 20)->nullable();
            $t->string('ip', 45)->nullable();
            $t->boolean('enabled')->default(true);
            $t->timestamp('first_seen')->nullable();
            $t->timestamp('last_seen')->nullable();
            $t->smallInteger('last_rssi')->nullable();
            $t->unsignedInteger('uptime_s')->nullable();
            $t->smallInteger('mq2_base')->nullable();
            $t->smallInteger('mq135_base')->nullable();
            $t->timestamps();
        });

        // One row per board per minute
        Schema::create('readings', function (Blueprint $t) {
            $t->id();
            $t->string('device_id', 40);
            $t->string('room', 80)->nullable();
            $t->dateTime('ts');
            $t->unsignedInteger('ts_unix');
            $t->string('time_source', 6)->default('ntp');   // ntp | uptime
            $t->unsignedSmallInteger('samples')->nullable();
            $t->smallInteger('mq2_avg')->nullable();
            $t->smallInteger('mq2_max')->nullable();
            $t->smallInteger('mq135_avg')->nullable();
            $t->smallInteger('mq135_max')->nullable();
            $t->smallInteger('sound_avg')->nullable();
            $t->smallInteger('sound_max')->nullable();
            $t->unsignedSmallInteger('motion_events')->nullable();
            $t->unsignedSmallInteger('motion_s')->nullable();
            $t->unsignedSmallInteger('vib_events')->nullable();
            $t->smallInteger('wifi_devices')->nullable();
            $t->smallInteger('rssi')->nullable();
            $t->timestamp('received_at')->nullable();
            $t->unique(['device_id', 'ts_unix']);
            $t->index('ts_unix');
            $t->index(['room', 'ts_unix']);
        });

        Schema::create('wifi_scans', function (Blueprint $t) {
            $t->id();
            $t->string('device_id', 40);
            $t->string('room', 80)->nullable();
            $t->dateTime('ts');
            $t->unsignedInteger('ts_unix');
            $t->smallInteger('people_devices');
            $t->smallInteger('total_seen');
            $t->json('device_hashes')->nullable();
            $t->unique(['device_id', 'ts_unix']);
            $t->index('ts_unix');
        });

        // Researcher ground-truth labels
        Schema::create('annotations', function (Blueprint $t) {
            $t->id();
            $t->dateTime('ts');
            $t->unsignedInteger('ts_unix')->index();
            $t->string('room', 80)->nullable();
            $t->smallInteger('people')->nullable();
            $t->string('activity', 60)->nullable();
            $t->string('note', 500)->nullable();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('ingest_logs', function (Blueprint $t) {
            $t->id();
            $t->string('device_id', 40)->nullable();
            $t->string('ip', 45)->nullable();
            $t->smallInteger('status');
            $t->unsignedSmallInteger('records')->nullable();
            $t->string('message', 255)->nullable();
            $t->timestamp('created_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ingest_logs');
        Schema::dropIfExists('annotations');
        Schema::dropIfExists('wifi_scans');
        Schema::dropIfExists('readings');
        Schema::dropIfExists('devices');
    }
};
