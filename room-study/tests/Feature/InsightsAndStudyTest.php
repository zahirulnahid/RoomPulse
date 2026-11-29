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
}
