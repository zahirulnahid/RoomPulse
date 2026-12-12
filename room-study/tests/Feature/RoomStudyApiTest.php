<?php

namespace Tests\Feature;

use App\Models\Device;
use App\Models\Reading;
use App\Models\User;
use App\Models\WifiScan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoomStudyApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['roomstudy.ingest_key' => 'test-key', 'roomstudy.read_token' => 'read-token', 'roomstudy.auto_register' => true]);
    }

    private function payload(array $over = []): array
    {
        $t = time() - 120;

        return array_merge([
            'device_id' => 'node-10851f', 'mac' => 'e0:98:06:10:85:1f', 'fw' => '2.0.0',
            'rssi' => -58, 'up_now' => 3600, 'mq2_base' => 100, 'mq135_base' => 512,
            'records' => [
                ['t' => $t, 'up' => 3480, 'n' => 240, 'mq2_avg' => 102, 'mq2_max' => 110, 'mq135_avg' => 515, 'mq135_max' => 520,
                 'sound_avg' => 4, 'sound_max' => 37, 'motion_events' => 2, 'motion_s' => 11, 'vib_events' => 0, 'wifi' => 3, 'rssi' => -57],
                ['t' => $t + 60, 'up' => 3540, 'n' => 240, 'mq2_avg' => 104, 'mq2_max' => 112, 'mq135_avg' => 516, 'mq135_max' => 521,
                 'sound_avg' => 5, 'sound_max' => 40, 'motion_events' => 0, 'motion_s' => 0, 'vib_events' => 1, 'wifi' => 3, 'rssi' => -57],
            ],
        ], $over);
    }

    public function test_rejects_wrong_key(): void
    {
        $this->postJson('/api/v1/ingest', $this->payload(), ['X-Api-Key' => 'nope'])->assertStatus(401);
        $this->assertSame(0, Reading::count());
    }

    public function test_ingest_registers_device_and_stores_readings(): void
    {
        $this->postJson('/api/v1/ingest', $this->payload(), ['X-Api-Key' => 'test-key'])
            ->assertOk()->assertJson(['ok' => true, 'inserted' => 2]);

        $d = Device::find('node-10851f');
        $this->assertNotNull($d);
        $this->assertSame(Device::hashMac('e0:98:06:10:85:1f'), $d->mac_hash);
        $this->assertSame(2, Reading::count());
        $r = Reading::orderBy('ts_unix')->first();
        $this->assertSame('ntp', $r->time_source);
        $this->assertSame(102, $r->mq2_avg);
        $this->assertSame(515, $r->mq135_avg);
        $this->assertSame(37, $r->sound_max);
        $this->assertSame(11, $r->motion_s);
        $this->assertSame(3, $r->wifi_devices);
        $this->assertSame(240, $r->samples);
    }

    public function test_retried_push_does_not_duplicate(): void
    {
        $p = $this->payload();
        $this->postJson('/api/v1/ingest', $p, ['X-Api-Key' => 'test-key'])->assertOk();
        $this->postJson('/api/v1/ingest', $p, ['X-Api-Key' => 'test-key'])->assertOk()->assertJson(['inserted' => 0]);
        $this->assertSame(2, Reading::count());
    }

    public function test_uptime_fallback_when_board_has_no_clock(): void
    {
        $p = $this->payload(['records' => [['t' => 0, 'up' => 3000, 'mq2_avg' => 1]]]);
        $this->postJson('/api/v1/ingest', $p, ['X-Api-Key' => 'test-key'])->assertOk();
        $r = Reading::first();
        $this->assertSame('uptime', $r->time_source);
        $this->assertEqualsWithDelta(time() - 600, $r->ts_unix, 3);
    }

    public function test_other_sensor_boards_are_not_counted_as_people(): void
    {
        Device::create(['device_id' => 'node-2', 'mac' => 'aa:bb:cc:dd:ee:ff', 'mac_hash' => Device::hashMac('aa:bb:cc:dd:ee:ff')]);
        $phone = Device::hashMac('11:22:33:44:55:66');
        $p = $this->payload(['scan' => ['t' => time() - 60, 'up' => 3540, 'total' => 2,
            'hashes' => [Device::hashMac('aa:bb:cc:dd:ee:ff'), $phone]]]);
        $p['records'][0]['wifi'] = 2;
        $p['records'][1]['wifi'] = 2;

        $this->postJson('/api/v1/ingest', $p, ['X-Api-Key' => 'test-key'])->assertOk();

        $scan = WifiScan::first();
        $this->assertEqualsWithDelta(time() - 60, $scan->ts_unix, 2);
        $this->assertSame(1, $scan->people_devices);
        $this->assertSame([$phone], $scan->device_hashes);
        $this->assertSame(1, Reading::first()->wifi_devices);
    }

    public function test_device_config_sends_default_or_per_board_channels(): void
    {
        config(['roomstudy.channels' => ['node-swapped' => ['ch_mq2' => 3, 'ch_mq135' => 1]]]);

        $this->getJson('/api/v1/device-config?device_id=node-normal')
            ->assertOk()->assertJson(['ch_mq2' => 1, 'ch_mq135' => 3, 'ch_sound' => 5]);
        $this->getJson('/api/v1/device-config?device_id=node-swapped')
            ->assertOk()->assertJson(['ch_mq2' => 3, 'ch_mq135' => 1, 'ch_sound' => 5]);
    }

    public function test_export_all_zip_contains_every_device_and_table(): void
    {
        $this->postJson('/api/v1/ingest', $this->payload(), ['X-Api-Key' => 'test-key'])->assertOk();
        $this->postJson('/api/v1/ingest', $this->payload(['device_id' => 'node-second']), ['X-Api-Key' => 'test-key'])->assertOk();

        $this->get('/data/export-all')->assertRedirect('/login');

        $res = $this->actingAs(User::factory()->create())->get('/data/export-all')->assertOk();
        $zip = new \ZipArchive;
        $zip->open($res->baseResponse->getFile()->getPathname());
        $readings = $zip->getFromName('readings.csv');
        $this->assertStringContainsString('node-10851f', $readings);
        $this->assertStringContainsString('node-second', $readings);
        $this->assertNotFalse($zip->getFromName('devices.csv'));
        $this->assertNotFalse($zip->getFromName('wifi_scans.csv'));
        $this->assertStringContainsString('readings.csv', $zip->getFromName('README.txt'));
        $zip->close();
    }

    public function test_mobile_app_requires_login_and_is_installable(): void
    {
        $this->get('/mobile')->assertRedirect('/login');
        $this->actingAs(User::factory()->create())->get('/mobile')
            ->assertOk()->assertSee('manifest.json', false)->assertSee('js/app.js', false);

        $manifest = json_decode(file_get_contents(public_path('manifest.json')), true);
        $this->assertSame('standalone', $manifest['display']);
        foreach ($manifest['icons'] as $icon) {
            $this->assertFileExists(public_path($icon['src']));
        }
        $this->assertFileExists(public_path('sw.js'));
    }

    public function test_disabled_device_is_rejected(): void
    {
        Device::create(['device_id' => 'node-10851f', 'enabled' => false]);
        $this->postJson('/api/v1/ingest', $this->payload(), ['X-Api-Key' => 'test-key'])->assertStatus(403);
    }

    public function test_validation_errors_are_json(): void
    {
        $this->post('/api/v1/ingest', ['device_id' => 'bad id!'], ['X-Api-Key' => 'test-key'])
            ->assertStatus(422)->assertJsonValidationErrors(['device_id', 'records']);
    }

    public function test_read_api_needs_token_and_returns_csv(): void
    {
        $this->postJson('/api/v1/ingest', $this->payload(), ['X-Api-Key' => 'test-key']);

        $this->getJson('/api/v1/readings')->assertStatus(401);
        $this->getJson('/api/v1/readings?device=node-10851f', ['Authorization' => 'Bearer read-token'])
            ->assertOk()->assertJsonCount(2, 'rows');

        $csv = $this->get('/api/v1/readings?format=csv&token=read-token')->assertOk()->streamedContent();
        $this->assertStringStartsWith('id,device_id,room,ts', $csv);
        $this->assertSame(3, substr_count(trim($csv), "\n") + 1);
    }

    public function test_dashboard_requires_login_and_can_label_and_edit(): void
    {
        $this->get('/')->assertRedirect('/login');

        $user = User::factory()->create();
        $this->postJson('/api/v1/ingest', $this->payload(), ['X-Api-Key' => 'test-key']);

        $this->actingAs($user)->get('/')->assertOk()->assertSee('RoomPulse');
        $this->actingAs($user)->getJson('/data/summary')->assertOk()->assertJsonPath('devices.0.device_id', 'node-10851f');
        $this->actingAs($user)->patchJson('/devices/node-10851f', ['room' => 'Lab 304', 'enabled' => true])->assertOk();
        $this->assertSame('Lab 304', Device::find('node-10851f')->room);
        $this->actingAs($user)->postJson('/annotations', ['room' => 'Lab 304', 'people' => 4, 'activity' => 'Meeting / talking'])->assertOk();
        $this->actingAs($user)->getJson('/data/annotations')->assertJsonPath('rows.0.people', 4);
    }
}
