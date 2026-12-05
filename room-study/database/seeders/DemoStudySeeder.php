<?php

namespace Database\Seeders;

use App\Models\Annotation;
use App\Models\Device;
use App\Models\IngestLog;
use App\Models\Reading;
use App\Models\StudyParticipant;
use App\Models\WifiScan;
use Illuminate\Database\Seeder;

class DemoStudySeeder extends Seeder
{
    public function run(): void
    {
        $now = time();
        $rooms = [
            ['id' => 'node-home01', 'name' => 'Living Room Node', 'room' => 'Home · Living Room', 'mq2' => 110, 'mq135' => 380, 'profile' => 'home_living'],
            ['id' => 'node-home02', 'name' => 'Kitchen Node', 'room' => 'Home · Kitchen', 'mq2' => 125, 'mq135' => 410, 'profile' => 'home_kitchen'],
            ['id' => 'node-lab304', 'name' => 'Lab 304 Node', 'room' => 'Study Lab 304', 'mq2' => 102, 'mq135' => 360, 'profile' => 'lab'],
            ['id' => 'node-dorm01', 'name' => 'Dorm Desk Node', 'room' => 'Dormitory Room', 'mq2' => 108, 'mq135' => 395, 'profile' => 'dorm'],
        ];

        foreach ($rooms as $r) {
            Device::updateOrCreate(['device_id' => $r['id']], [
                'name' => $r['name'],
                'room' => $r['room'],
                'fw' => '2.2.0',
                'enabled' => true,
                'first_seen' => now()->subDays(2),
                'last_seen' => now()->subMinutes(2),
                'last_rssi' => -54,
                'uptime_s' => 86400,
                'mq2_base' => $r['mq2'],
                'mq135_base' => $r['mq135'],
            ]);

            // Seed 6 hours of 2-minute intervals (180 points per room)
            for ($m = 360; $m >= 0; $m -= 2) {
                $ts = $now - $m * 60;
                $hour = (int) date('G', $ts);
                $active = ($hour >= 8 && $hour <= 23);

                $mq2Avg = $r['mq2'] + random_int(-6, 14);
                $mq135Avg = $r['mq135'] + ($active ? random_int(15, 75) : random_int(-10, 15));
                $soundMax = $active ? random_int(18, 85) : random_int(4, 15);
                $motionS = $active ? random_int(0, 38) : 0;
                $vib = $active && random_int(0, 4) === 0 ? random_int(1, 5) : 0;
                $wifi = $active ? ($r['profile'] === 'lab' ? random_int(3, 8) : random_int(1, 4)) : 1;

                // Simulate a realistic cooking / aerosol spike in kitchen ~40m ago
                if ($r['profile'] === 'home_kitchen' && $m >= 32 && $m <= 44) {
                    $mq2Avg += 140;
                    $mq135Avg += 160;
                    $soundMax += 40;
                }
                // Simulate a stuffy study session in Lab 304 ~20m ago
                if ($r['profile'] === 'lab' && $m >= 10 && $m <= 28) {
                    $mq135Avg += 130;
                    $wifi = 7;
                    $motionS = random_int(25, 50);
                }

                Reading::updateOrCreate(
                    ['device_id' => $r['id'], 'ts_unix' => $ts],
                    [
                        'room' => $r['room'],
                        'ts' => date('Y-m-d H:i:s', $ts),
                        'time_source' => 'ntp',
                        'samples' => 240,
                        'mq2_avg' => $mq2Avg,
                        'mq2_max' => $mq2Avg + random_int(4, 22),
                        'mq135_avg' => $mq135Avg,
                        'mq135_max' => $mq135Avg + random_int(5, 25),
                        'sound_avg' => max(2, (int) round($soundMax * 0.35)),
                        'sound_max' => $soundMax,
                        'motion_events' => $motionS > 0 ? random_int(1, 5) : 0,
                        'motion_s' => $motionS,
                        'vib_events' => $vib,
                        'wifi_devices' => $wifi,
                        'rssi' => random_int(-64, -48),
                    ]
                );

                if ($m % 10 === 0) {
                    WifiScan::updateOrCreate(
                        ['device_id' => $r['id'], 'ts_unix' => $ts],
                        [
                            'room' => $r['room'],
                            'ts' => date('Y-m-d H:i:s', $ts),
                            'total_seen' => $wifi + 1,
                            'sensors_seen' => 1,
                            'people_devices' => $wifi,
                            'mac_hashes' => json_encode([]),
                        ]
                    );
                }
            }

            IngestLog::create([
                'device_id' => $r['id'],
                'ip' => '192.168.1.122',
                'status' => 200,
                'records' => 10,
                'message' => 'demo seeded',
            ]);
        }

        // Ground-truth annotations
        $notes = [
            ['room' => 'Home · Kitchen', 'offset' => 40, 'people' => 2, 'activity' => 'Eating / cooking', 'note' => 'Cooking dinner; transient smoke spike'],
            ['room' => 'Study Lab 304', 'offset' => 20, 'people' => 6, 'activity' => 'Meeting / talking', 'note' => 'Group project meeting with door closed'],
            ['room' => 'Home · Living Room', 'offset' => 15, 'people' => 3, 'activity' => 'Working / studying', 'note' => 'Family evening reading'],
        ];
        foreach ($notes as $n) {
            $ts = $now - $n['offset'] * 60;
            Annotation::firstOrCreate(
                ['room' => $n['room'], 'note' => $n['note']],
                ['ts' => date('Y-m-d H:i:s', $ts), 'ts_unix' => $ts, 'people' => $n['people'], 'activity' => $n['activity']]
            );
        }

        // Sample thematic codes (Braun & Clarke 2006) on a demo participant
        $p = StudyParticipant::firstOrCreate(
            ['code' => 'DEMO-P01'],
            ['tier_order' => [1, 2, 3, 4], 'language' => 'en', 'group' => 'home_user', 'consent' => true, 'started_at' => now()]
        );
        if (empty($p->qualitative_feedback['thematic_codes'])) {
            $p->update([
                'qualitative_feedback' => [
                    'thematic_codes' => [
                        ['code' => 'plain_badges_faster', 'theme' => 'Plain-language clarity', 'quote' => 'Summary badges were much faster to read than raw numbers.'],
                        ['code' => 'confidence_calibrates_trust', 'theme' => 'Calibrated trust & confidence', 'quote' => 'Seeing the baseline comparison helped me tell a spray spike from real smoke.'],
                    ],
                ],
            ]);
        }
    }
}
