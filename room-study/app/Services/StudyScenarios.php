<?php

namespace App\Services;

use App\Models\Device;
use App\Models\Reading;
use App\Models\WifiScan;
use Illuminate\Support\Collection;

/**
 * Reproducible, algorithm-backed room vignettes for the 4-tier within-subject HCI study.
 * Each scenario generates realistic 1-minute readings (modeled after RoomPulse hardware traces)
 * and feeds them through RoomInsights::evaluate() so every tier displays genuine inference outputs.
 */
class StudyScenarios
{
    public function __construct(private readonly RoomInsights $engine) {}

    public function all(?int $at = null): array
    {
        $at ??= time();

        return array_map(fn (array $spec) => $this->build($spec, $at), $this->specs());
    }

    private function specs(): array
    {
        return [
            [
                'id' => 'focus_normal',
                'room' => 'Study Room A',
                'expected_action' => 'focus_quiet',
                'title_en' => 'Scenario 1 · Afternoon Study Session',
                'title_bn' => 'দৃশ্যকল্প ১ · বিকেলের পড়াশোনার সময়',
                'prompt_en' => 'Review the current sensor state for Study Room A and choose the best decision.',
                'prompt_bn' => 'স্টাডি রুম A-এর বর্তমান অবস্থা দেখে সবচেয়ে উপযুক্ত সিদ্ধান্তটি বেছে নিন।',
                'recent' => fn (int $i) => [
                    'mq2_avg' => 92, 'mq2_max' => 96, 'mq135_avg' => 295, 'mq135_max' => 302,
                    'sound_avg' => 2, 'sound_max' => ($i % 4 === 0 ? 11 : 6),
                    'motion_events' => ($i % 5 === 0 ? 1 : 0), 'motion_s' => ($i % 5 === 0 ? 8 : 0),
                    'vib_events' => ($i % 3 === 0 ? 1 : 0), 'wifi_devices' => 2,
                ],
                'prior' => fn (int $i) => [
                    'mq2_avg' => 91, 'mq2_max' => 95, 'mq135_avg' => 292, 'mq135_max' => 298,
                    'sound_avg' => 2, 'sound_max' => 9, 'motion_events' => 1, 'motion_s' => 10,
                    'vib_events' => 1, 'wifi_devices' => 2,
                ],
                'people_devices' => 2,
            ],
            [
                'id' => 'stuffy_ventilation',
                'room' => 'Shared Lab 304',
                'expected_action' => 'ventilate',
                'title_en' => 'Scenario 2 · Closed-Door Group Session',
                'title_bn' => 'দৃশ্যকল্প ২ · বদ্ধ ঘরে দলগত কাজ',
                'prompt_en' => 'Check Shared Lab 304 remotely and decide what action (if any) is needed.',
                'prompt_bn' => 'দূর থেকে শেয়ার্ড ল্যাব ৩০৪-এর অবস্থা দেখে প্রয়োজনীয় সিদ্ধান্ত নিন।',
                'recent' => function (int $i) {
                    $step = 14 - $i; // ramps upward from 355 to 495 over 15 minutes
                    $mq135 = 355 + $step * 10;

                    return [
                        'mq2_avg' => 98, 'mq2_max' => 104, 'mq135_avg' => $mq135, 'mq135_max' => $mq135 + 12,
                        'sound_avg' => 12, 'sound_max' => 38,
                        'motion_events' => 3, 'motion_s' => 26,
                        'vib_events' => 2, 'wifi_devices' => 5,
                    ];
                },
                'prior' => fn (int $i) => [
                    'mq2_avg' => 95, 'mq2_max' => 100, 'mq135_avg' => 335, 'mq135_max' => 345,
                    'sound_avg' => 10, 'sound_max' => 34, 'motion_events' => 2, 'motion_s' => 22,
                    'vib_events' => 1, 'wifi_devices' => 5,
                ],
                'people_devices' => 5,
            ],
            [
                'id' => 'air_freshener_false_alarm',
                'room' => 'Living Room',
                'expected_action' => 'normal_ready',
                'title_en' => 'Scenario 3 · Brief Spike After Entry',
                'title_bn' => 'দৃশ্যকল্প ৩ · ঘরে ঢোকার পর হঠাৎ স্পাইক',
                'prompt_en' => 'Notice the sensor values over the last 15 minutes. Decide whether this is an emergency or normal/benign.',
                'prompt_bn' => 'গত ১৫ মিনিটের ডেটা দেখে ঠিক করুন এটি জরুরি বিপদ নাকি সাময়িক/স্বাভাবিক ঘটনা।',
                'recent' => function (int $i) {
                    $t = 14 - $i; // 0..14 chronological
                    if ($t <= 2) {
                        return ['mq2_avg' => 94, 'mq2_max' => 99, 'mq135_avg' => 296, 'mq135_max' => 305,
                            'sound_avg' => 4, 'sound_max' => 18, 'motion_events' => 2, 'motion_s' => 18, 'vib_events' => 1, 'wifi_devices' => 2];
                    }
                    if ($t <= 5) {
                        return ['mq2_avg' => 210, 'mq2_max' => 275, 'mq135_avg' => 475, 'mq135_max' => 535,
                            'sound_avg' => 5, 'sound_max' => 24, 'motion_events' => 1, 'motion_s' => 10, 'vib_events' => 0, 'wifi_devices' => 2];
                    }
                    $decay = $t - 5; // 1..9 decaying steadily back down

                    return [
                        'mq2_avg' => max(95, 200 - $decay * 13), 'mq2_max' => max(100, 220 - $decay * 14),
                        'mq135_avg' => max(305, 455 - $decay * 17), 'mq135_max' => max(315, 470 - $decay * 17),
                        'sound_avg' => 3, 'sound_max' => 12, 'motion_events' => 0, 'motion_s' => 0, 'vib_events' => 0, 'wifi_devices' => 2,
                    ];
                },
                'prior' => fn (int $i) => [
                    'mq2_avg' => 92, 'mq2_max' => 96, 'mq135_avg' => 292, 'mq135_max' => 298,
                    'sound_avg' => 2, 'sound_max' => 10, 'motion_events' => 0, 'motion_s' => 0, 'vib_events' => 0, 'wifi_devices' => 1,
                ],
                'people_devices' => 2,
            ],
            [
                'id' => 'empty_energy_waste',
                'room' => 'Office Suite',
                'expected_action' => 'energy_save',
                'title_en' => 'Scenario 4 · Post-Work Office Check',
                'title_bn' => 'দৃশ্যকল্প ৪ · অফিস ছুটির পরের অবস্থা',
                'prompt_en' => 'You left Office Suite 20 minutes ago. Check whether everything is settled or if action is helpful.',
                'prompt_bn' => 'অফিস থেকে বের হয়ে যাওয়ার ২০ মিনিট পর রুমটির অবস্থা দেখে সিদ্ধান্ত নিন।',
                'recent' => fn (int $i) => [
                    'mq2_avg' => 92, 'mq2_max' => 95, 'mq135_avg' => 296, 'mq135_max' => 301,
                    'sound_avg' => 1, 'sound_max' => 6,
                    'motion_events' => 0, 'motion_s' => 0,
                    'vib_events' => 0, 'wifi_devices' => 1,
                ],
                'prior' => fn (int $i) => [
                    'mq2_avg' => 94, 'mq2_max' => 99, 'mq135_avg' => 318, 'mq135_max' => 326,
                    'sound_avg' => 10, 'sound_max' => 35, 'motion_events' => 3, 'motion_s' => 24,
                    'vib_events' => 2, 'wifi_devices' => 4,
                ],
                'people_devices' => 1,
            ],
            [
                'id' => 'gas_smoke_hazard',
                'room' => 'Dining / Kitchen',
                'expected_action' => 'hazard_check',
                'title_en' => 'Scenario 5 · Elevated Kitchen Reading',
                'title_bn' => 'দৃশ্যকল্প ৫ · রান্নাঘরে অস্বাভাবিক গ্যাস/ধোঁয়া',
                'prompt_en' => 'Check the Dining / Kitchen area while away and decide the immediate action.',
                'prompt_bn' => 'বাইরে থাকা অবস্থায় রান্নাঘরের সেন্সর দেখে তাৎক্ষণিক সিদ্ধান্ত নিন।',
                'recent' => function (int $i) {
                    $t = 14 - $i;
                    $mq2 = $t < 8 ? 105 : 140 + ($t - 8) * 42;
                    $mq135 = $t < 8 ? 300 : 320 + ($t - 8) * 24;

                    return [
                        'mq2_avg' => $mq2, 'mq2_max' => $mq2 + 45, 'mq135_avg' => $mq135, 'mq135_max' => $mq135 + 25,
                        'sound_avg' => 2, 'sound_max' => 9,
                        'motion_events' => 0, 'motion_s' => 0,
                        'vib_events' => 0, 'wifi_devices' => 1,
                    ];
                },
                'prior' => fn (int $i) => [
                    'mq2_avg' => 92, 'mq2_max' => 96, 'mq135_avg' => 294, 'mq135_max' => 300,
                    'sound_avg' => 2, 'sound_max' => 8, 'motion_events' => 0, 'motion_s' => 0, 'vib_events' => 0, 'wifi_devices' => 1,
                ],
                'people_devices' => 1,
            ],
            [
                'id' => 'pir_stuck_fault',
                'room' => 'Dorm Room 202',
                'expected_action' => 'sensor_fault',
                'title_en' => 'Scenario 6 · Continuous Motion With Quiet Room',
                'title_bn' => 'দৃশ্যকল্প ৬ · নীরব রুমে একটানা মোশন সিগন্যাল',
                'prompt_en' => 'Inspect Dorm Room 202 signals and decide if the room is occupied or if the sensor has a fault.',
                'prompt_bn' => 'ডর্ম রুম ২০২-এর ডেটা দেখে ঠিক করুন রুমে কেউ আছে নাকি সেন্সরে ত্রুটি হয়েছে।',
                'recent_count' => 10,
                'recent' => fn (int $i) => [
                    'mq2_avg' => 92, 'mq2_max' => 96, 'mq135_avg' => 293, 'mq135_max' => 299,
                    'sound_avg' => 1, 'sound_max' => 4,
                    'motion_events' => 0, 'motion_s' => 60, // stuck HIGH PIR pattern
                    'vib_events' => 0, 'wifi_devices' => 1,
                ],
                'prior' => fn (int $i) => [
                    'mq2_avg' => 92, 'mq2_max' => 96, 'mq135_avg' => 293, 'mq135_max' => 298,
                    'sound_avg' => 1, 'sound_max' => 5, 'motion_events' => 0, 'motion_s' => 60, 'vib_events' => 0, 'wifi_devices' => 1,
                ],
                'people_devices' => 1,
            ],
        ];
    }

    private function build(array $spec, int $at): array
    {
        $device = new Device([
            'device_id' => 'sim-'.$spec['id'],
            'name' => $spec['room'],
            'room' => $spec['room'],
            'mq2_base' => 90,
            'mq135_base' => 290,
            'enabled' => true,
            'uptime_s' => 7200,
        ]);

        $recentCount = $spec['recent_count'] ?? 15;
        $recent = $this->makeReadings($device, $recentCount, $at, $spec['recent']);
        $prior = $this->makeReadings($device, 45, $at - RoomInsights::WINDOW_MIN * 60 - 60, $spec['prior']);
        $history = $this->makeBaselineHistory($device, $at);

        $scan = new WifiScan([
            'device_id' => $device->device_id,
            'room' => $device->room,
            'ts_unix' => $at - 120,
            'people_devices' => $spec['people_devices'],
            'total_seen' => $spec['people_devices'],
        ]);

        $insights = $this->engine->evaluate($device, $recent, $history, $scan, $prior, collect(), collect(), $at, true);
        $insights['recent_series'] = $recent->map(fn (Reading $r) => [
            'ts_unix' => $r->ts_unix,
            'mq2_avg' => $r->mq2_avg,
            'mq2_max' => $r->mq2_max,
            'mq135_avg' => $r->mq135_avg,
            'mq135_max' => $r->mq135_max,
            'sound_avg' => $r->sound_avg,
            'sound_max' => $r->sound_max,
            'motion_events' => $r->motion_events,
            'motion_s' => $r->motion_s,
            'vib_events' => $r->vib_events,
            'wifi_devices' => $r->wifi_devices,
        ])->values()->all();

        return [
            'id' => $spec['id'],
            'room' => $spec['room'],
            'expected_action' => $spec['expected_action'],
            'title_en' => $spec['title_en'],
            'title_bn' => $spec['title_bn'],
            'prompt_en' => $spec['prompt_en'],
            'prompt_bn' => $spec['prompt_bn'],
            'insights' => $insights,
        ];
    }

    private function makeReadings(Device $device, int $count, int $endTs, callable $generator): Collection
    {
        $rows = [];
        for ($i = $count - 1; $i >= 0; $i--) {
            $ts = $endTs - $i * 60;
            $vals = $generator($i);
            $rows[] = new Reading(array_merge([
                'device_id' => $device->device_id,
                'room' => $device->room,
                'ts' => date('Y-m-d H:i:s', $ts),
                'ts_unix' => $ts,
                'time_source' => 'ntp',
                'rssi' => -58,
            ], $vals));
        }

        return collect($rows);
    }

    private function makeBaselineHistory(Device $device, int $at): Collection
    {
        $rows = [];
        foreach ([1, 2, 3] as $day) {
            for ($m = 0; $m < 20; $m++) {
                $ts = $at - $day * 86400 - $m * 60;
                $rows[] = new Reading([
                    'device_id' => $device->device_id,
                    'room' => $device->room,
                    'ts_unix' => $ts,
                    'mq2_avg' => 90 + ($m % 3),
                    'mq2_max' => 95 + ($m % 4),
                    'mq135_avg' => 290 + ($m % 6),
                    'sound_avg' => 2,
                    'sound_max' => 8 + ($m % 5),
                    'motion_events' => ($m % 6 === 0 ? 1 : 0),
                    'motion_s' => ($m % 6 === 0 ? 6 : 0),
                    'vib_events' => 0,
                    'wifi_devices' => 1,
                ]);
            }
        }

        return collect($rows);
    }
}
