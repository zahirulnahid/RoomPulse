<?php

namespace Tests\Feature;

use App\Models\Device;
use App\Models\QuestionnaireResponse;
use App\Models\Reading;
use App\Models\StudyParticipant;
use App\Models\User;
use App\Services\RoomInsights;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InsightsAndStudyTest extends TestCase
{
    use RefreshDatabase;

    private function device(): Device
    {
        return Device::create(['device_id' => 'node-a', 'room' => 'Lab 1', 'mq2_base' => 100, 'mq135_base' => 400, 'last_seen' => now()]);
    }

    /** One reading per minute for $minutes, ending now. */
    private function readings(int $minutes, array|\Closure $values, int $endAgo = 0): void
    {
        $now = time() - $endAgo;
        for ($i = $minutes - 1; $i >= 0; $i--) {
            $ts = $now - $i * 60;
            Reading::create(array_merge([
                'device_id' => 'node-a', 'room' => 'Lab 1', 'ts' => date('Y-m-d H:i:s', $ts), 'ts_unix' => $ts, 'time_source' => 'ntp',
                'mq2_avg' => 100, 'mq2_max' => 105, 'mq135_avg' => 400, 'mq135_max' => 410, 'sound_avg' => 5, 'sound_max' => 20,
                'motion_events' => 0, 'motion_s' => 0, 'vib_events' => 0, 'wifi_devices' => 1,
            ], is_callable($values) ? $values($i) : $values));
        }
    }

    public function test_empty_quiet_room_is_comfortable(): void
    {
        $d = $this->device();
        $this->readings(15, []);
        $r = app(RoomInsights::class)->forDevice($d);

        $this->assertSame('empty', $r['states']['occupancy']['state']);
        $this->assertSame('good', $r['states']['air']['level']);
        $this->assertSame('quiet', $r['states']['noise']['level']);
        $this->assertSame('all_good', $r['recommendations'][0]['code']);
        $this->assertSame([], $r['quality']['issues']);
    }

    public function test_occupied_room_with_stale_air_recommends_ventilation_with_evidence(): void
    {
        $d = $this->device();
        $this->readings(15, ['mq135_avg' => 620, 'mq135_max' => 640, 'motion_s' => 25, 'motion_events' => 3, 'sound_max' => 90, 'wifi_devices' => 4]);
        $r = app(RoomInsights::class)->forDevice($d);

        $this->assertNotSame('empty', $r['states']['occupancy']['state']);
        $this->assertSame('poor', $r['states']['air']['level']);
        $vent = collect($r['recommendations'])->firstWhere('code', 'ventilate');
        $this->assertNotNull($vent);
        $this->assertGreaterThan(0, $vent['confidence']);
        $this->assertSame('mq135', $vent['evidence'][0]['signal']);
        $this->assertSame(400, $vent['evidence'][0]['baseline']);
    }

    public function test_gas_spike_is_critical_and_first(): void
    {
        $d = $this->device();
        $this->readings(15, fn ($i) => $i === 0 ? ['mq2_max' => 480, 'mq2_avg' => 300] : []);
        $r = app(RoomInsights::class)->forDevice($d);

        $this->assertTrue($r['states']['air']['gas_alert']);
        $this->assertSame('gas_check', $r['recommendations'][0]['code']);
        $this->assertSame('critical', $r['recommendations'][0]['severity']);
    }

    public function test_offline_sensor_is_reported_as_data_quality_issue(): void
    {
        $d = Device::create(['device_id' => 'node-a', 'room' => 'Lab 1', 'last_seen' => now()->subHour()]);
        $r = app(RoomInsights::class)->forDevice($d);

        $codes = array_column($r['quality']['issues'], 'code');
        $this->assertContains('offline', $codes);
        $this->assertContains('no_recent_data', $codes);
        $this->assertSame('check_sensor', $r['recommendations'][0]['code']);
    }

    public function test_routine_anomaly_needs_history_and_then_fires(): void
    {
        $d = $this->device();
        // 3 previous days, same hour: always still
        foreach ([1, 2, 3] as $day) {
            $this->readings(40, ['motion_s' => 0], $day * 86400 - 1200);
        }
        $this->readings(15, ['motion_s' => 40, 'motion_events' => 4]);
        $r = app(RoomInsights::class)->forDevice($d);

        $this->assertContains('activity_high', array_column($r['anomalies'], 'code'));
    }

    public function test_insights_endpoints_require_auth(): void
    {
        $this->device();
        $this->getJson('/data/insights')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/data/insights')->assertOk()->assertJsonPath('rooms.0.device_id', 'node-a');
        config(['roomstudy.read_token' => 'rt']);
        $this->getJson('/api/v1/insights?device=node-a', ['Authorization' => 'Bearer rt'])->assertOk()->assertJsonStructure(['states', 'quality', 'recommendations']);
    }

    public function test_full_study_session_flow(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        $p1 = $this->postJson('/study/participants', ['consent' => true, 'group' => 'student'])->assertCreated()->json();
        $p2 = $this->postJson('/study/participants', ['consent' => true])->assertCreated()->json();
        $this->assertSame('P01', $p1['code']);
        $this->assertSame(StudyParticipant::LATIN_SQUARE[0], $p1['tier_order']);
        $this->assertSame(StudyParticipant::LATIN_SQUARE[1], $p2['tier_order']);
        $this->postJson('/study/participants', ['group' => 'x'])->assertStatus(422);   // consent required

        $this->postJson('/study/events', ['events' => [
            ['event' => 'tier_start', 'tier' => 1, 'participant_code' => 'P01', 'client_ms' => 1],
            ['event' => 'explain_open', 'tier' => 1, 'target' => 'ventilate', 'participant_code' => 'P01'],
        ]])->assertOk()->assertJson(['stored' => 2]);

        $this->postJson('/study/feedback', ['device_id' => 'node-a', 'insight_code' => 'ventilate', 'verdict' => 'correct', 'tier' => 1, 'participant_code' => 'P01'])->assertOk();

        // SUS all neutral (3) = 50; trust with reversed items
        $this->postJson('/study/questionnaire', ['participant_code' => 'P01', 'tier' => 1, 'instrument' => 'sus', 'answers' => array_fill(0, 10, 3), 'seconds_on_tier' => 90])
            ->assertOk()->assertJson(['score' => 50]);
        $this->postJson('/study/questionnaire', ['participant_code' => 'P01', 'tier' => 1, 'instrument' => 'trust', 'answers' => [7, 7, 7, 7, 1, 1]])
            ->assertOk()->assertJson(['score' => 7]);
        $this->postJson('/study/questionnaire', ['participant_code' => 'P01', 'tier' => 1, 'instrument' => 'sus', 'answers' => [3, 3]])->assertStatus(422);

        foreach (range(1, 4) as $_) {
            $last = $this->postJson('/study/participants/P01/advance')->assertOk()->json();
        }
        $this->assertNotNull($last['completed_at']);

        $res = $this->getJson('/data/study')->assertOk();
        $tier1 = collect($res->json('by_tier'))->firstWhere('tier', 1);
        $this->assertEquals(50, $tier1['sus']['mean']);
        $this->assertSame(1, $tier1['feedback']['correct']);
        $this->assertSame(1, $tier1['explain_opens']);

        $csv = $this->get('/data/study/export/questionnaire_responses')->assertOk()->streamedContent();
        $this->assertStringContainsString('participant_code', $csv);
        $this->get('/data/study/export/users')->assertNotFound();
    }

    public function test_sus_scoring_matches_reference(): void
    {
        $this->assertSame(100.0, QuestionnaireResponse::susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]));
        $this->assertSame(0.0, QuestionnaireResponse::susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]));
    }

    public function test_maintenance_links_need_deploy_token(): void
    {
        config(['roomstudy.deploy_token' => 'dt', 'roomstudy.ingest_key' => 'k']);
        $this->get('/api/migrate')->assertUnauthorized();
        $this->get('/api/test-ingest')->assertUnauthorized();
        $this->get('/api/migrate?token=dt')->assertOk()->assertJson(['ok' => true]);
        $this->get('/api/test-ingest?token=dt')->assertOk()->assertJson(['ok' => true]);

        config(['roomstudy.deploy_token' => '']);
        $this->get('/api/migrate?token=')->assertNotFound();
    }

    public function test_stuck_pir_sensor_is_flagged_and_excluded_from_occupancy(): void
    {
        $d = $this->device();
        $this->readings(15, ['motion_s' => 60, 'motion_events' => 0, 'sound_max' => 5, 'wifi_devices' => 1]);
        $r = app(RoomInsights::class)->forDevice($d);

        $faults = collect($r['quality']['issues'])->where('code', 'sensor_fault')->pluck('params.sensor')->all();
        $this->assertContains('PIR Motion', $faults);
        $this->assertSame('empty', $r['states']['occupancy']['state']);
    }

    public function test_transient_aerosol_spike_is_disambiguated_from_gas_hazard(): void
    {
        $d = $this->device();
        $this->readings(15, function ($i) {
            $t = 14 - $i; // chronological 0..14
            if ($t >= 2 && $t <= 4) {
                return ['mq2_avg' => 230, 'mq2_max' => 290, 'mq135_avg' => 520, 'mq135_max' => 560, 'motion_s' => 15, 'motion_events' => 2];
            }
            if ($t > 4) {
                $decay = $t - 4;

                return [
                    'mq2_avg' => max(102, 210 - $decay * 15),
                    'mq2_max' => max(106, 225 - $decay * 16),
                    'mq135_avg' => max(405, 500 - $decay * 12),
                    'mq135_max' => max(412, 515 - $decay * 12),
                ];
            }

            return [];
        });

        $r = app(RoomInsights::class)->forDevice($d);
        $this->assertFalse($r['states']['air']['gas_alert']);
        $this->assertTrue($r['states']['air']['aerosol_like']);
        $this->assertContains('aerosol_spike', array_column($r['recommendations'], 'code'));
        $this->assertNotContains('gas_check', array_column($r['recommendations'], 'code'));
    }

    public function test_solo_focus_and_energy_save_recommendations(): void
    {
        $d = $this->device();
        $this->readings(15, fn ($i) => [
            'wifi_devices' => 2,
            'sound_max' => 10,
            'motion_s' => $i % 4 === 0 ? 10 : 0,
            'motion_events' => $i % 4 === 0 ? 1 : 0,
        ]);
        $focusRes = app(RoomInsights::class)->forDevice($d);
        $this->assertContains('focus_mode', array_column($focusRes['recommendations'], 'code'));

        // Prior 20m occupied followed by 15m empty triggers energy_save
        Reading::query()->delete();
        $this->readings(20, ['motion_s' => 25, 'motion_events' => 3, 'wifi_devices' => 4], 16 * 60);
        $this->readings(15, ['motion_s' => 0, 'motion_events' => 0, 'wifi_devices' => 1]);
        $energyRes = app(RoomInsights::class)->forDevice($d);
        $this->assertContains('energy_save', array_column($energyRes['recommendations'], 'code'));
    }

    public function test_hitl_normal_feedback_adapts_recommendations(): void
    {
        $d = $this->device();
        $this->readings(15, ['mq135_avg' => 630, 'mq135_max' => 640, 'motion_s' => 20, 'motion_events' => 2, 'wifi_devices' => 3]);

        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/study/feedback', [
            'device_id' => 'node-a', 'insight_code' => 'ventilate', 'verdict' => 'normal', 'tier' => 4,
        ])->assertOk();

        $r = app(RoomInsights::class)->forDevice($d);
        $this->assertGreaterThanOrEqual(1, $r['hitl']['normal_overrides']['ventilate'] ?? 0);
        $this->assertTrue($r['hitl']['adapted']);
    }

    public function test_scenarios_decisions_and_expanded_questionnaires(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        $p = $this->postJson('/study/participants', [
            'consent' => true, 'language' => 'bn', 'age_group' => '18-24', 'tech_level' => 'novice', 'living_context' => 'dorm_shared',
        ])->assertCreated()->json();
        $this->assertSame('novice', $p['tech_level']);
        $scenarios = $this->getJson('/data/study/scenarios')->assertOk()->json('scenarios');
        $this->assertCount(6, $scenarios);

        $byId = collect($scenarios)->keyBy('id');
        $this->assertContains('focus_mode', array_column($byId['focus_normal']['insights']['recommendations'], 'code'));
        $this->assertContains('ventilate', array_column($byId['stuffy_ventilation']['insights']['recommendations'], 'code'));
        $this->assertContains('aerosol_spike', array_column($byId['air_freshener_false_alarm']['insights']['recommendations'], 'code'));
        $this->assertContains('energy_save', array_column($byId['empty_energy_waste']['insights']['recommendations'], 'code'));
        $this->assertSame('gas_check', $byId['gas_smoke_hazard']['insights']['recommendations'][0]['code']);
        $this->assertContains('sensor_fault', array_column($byId['pir_stuck_fault']['insights']['quality']['issues'], 'code'));

        $this->postJson('/study/decisions', [
            'participant_code' => $p['code'],
            'tier' => 4,
            'scenario_id' => 'air_freshener_false_alarm',
            'selected_action' => 'normal_ready',
            'expected_action' => 'normal_ready',
            'confidence' => 6,
            'latency_ms' => 4200,
        ])->assertOk()->assertJson(['ok' => true, 'is_correct' => true]);

        $this->postJson('/study/decisions', [
            'participant_code' => $p['code'],
            'tier' => 4,
            'scenario_id' => 'pir_stuck_fault',
            'selected_action' => 'hazard_check',
            'expected_action' => 'sensor_fault',
            'confidence' => 4,
            'latency_ms' => 5100,
        ])->assertOk()->assertJson(['ok' => true, 'is_correct' => false]);

        $this->postJson('/study/questionnaire', ['participant_code' => $p['code'], 'tier' => 4, 'instrument' => 'workload', 'answers' => [2, 2, 3, 1]])
            ->assertOk()->assertJson(['score' => 2]);
        $this->postJson('/study/questionnaire', ['participant_code' => $p['code'], 'tier' => 4, 'instrument' => 'privacy', 'answers' => [7, 6, 5]])
            ->assertOk()->assertJson(['score' => 6]);
        $this->postJson('/study/questionnaire', ['participant_code' => $p['code'], 'tier' => 4, 'instrument' => 'seq', 'answers' => [6]])
            ->assertOk()->assertJson(['score' => 6]);

        // Feedback Undo (slip recovery) and qualitative interview submission
        $fbRes = $this->postJson('/study/feedback', [
            'device_id' => 'sim-focus_normal', 'insight_code' => 'focus_mode', 'verdict' => 'normal', 'tier' => 4, 'participant_code' => $p['code'],
        ])->assertOk()->json();
        $this->deleteJson('/study/feedback/'.$fbRes['id'])->assertOk();

        $this->postJson('/study/participants/'.$p['code'].'/qualitative', [
            'preferred_tier' => 4,
            'preferred_reason' => 'Why evidence helped distinguish spray from gas.',
            'privacy_concern' => 'None without cameras.',
        ])->assertOk();

        // Fallback participant_id event logging resolves participant_code
        $this->postJson('/study/events', ['events' => [
            ['event' => 'explain_open', 'tier' => 4, 'participant_id' => $p['id'], 'scenario_id' => 'air_freshener_false_alarm'],
        ]])->assertOk()->assertJson(['stored' => 1]);

        $study = $this->getJson('/data/study')->assertOk();
        $tier4 = collect($study->json('by_tier'))->firstWhere('tier', 4);
        $this->assertEquals(50.0, $tier4['decisions']['accuracy_pct']);
        $this->assertEquals(100.0, $tier4['decisions']['false_alarm_accuracy_pct']);
        $this->assertEquals(0.0, $tier4['decisions']['fault_accuracy_pct']);
        $this->assertSame(1, $tier4['decisions']['over_reliance']);
        $this->assertEquals(6.0, $tier4['privacy']['mean']);
        $this->assertSame(1, $tier4['explain_opens']);

        $csv = $this->get('/data/study/export/study_decisions')->assertOk()->streamedContent();
        $this->assertStringContainsString('air_freshener_false_alarm', $csv);
    }
}
