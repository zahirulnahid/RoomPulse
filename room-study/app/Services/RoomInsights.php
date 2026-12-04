<?php

namespace App\Services;

use App\Models\Device;
use App\Models\InsightFeedback;
use App\Models\Reading;
use App\Models\WifiScan;
use Illuminate\Support\Collection;

/**
 * Explainable room-state inference.
 *
 * Turns raw one-minute sensor summaries into human-level states (occupancy, air, noise, comfort),
 * habitability readiness, routine anomalies, and autonomy-preserving recommendations. Every output carries:
 *   - evidence[]   : the signals and baselines it is based on (what a "Why?" explanation shows)
 *   - confidence   : 0..1, lowered by disagreeing signals, sensor faults, and missing data
 * Texts are NOT produced here: the UI renders codes + params in English or Bangla.
 */
class RoomInsights
{
    public const WINDOW_MIN = 15;        // "now" = last 15 minutes
    public const BASELINE_DAYS = 7;      // routine = previous 7 days

    public function forDevice(Device $device, ?int $at = null): array
    {
        $isHistorical = $at !== null && $at < time() - 300;
        $at ??= time();
        $from = $at - self::WINDOW_MIN * 60;

        $recent = Reading::where('device_id', $device->device_id)
            ->whereBetween('ts_unix', [$from, $at])->orderBy('ts_unix')->get();

        $prior = Reading::where('device_id', $device->device_id)
            ->whereBetween('ts_unix', [$from - 3600, $from - 1])->orderBy('ts_unix')->get();

        $history = Reading::where('device_id', $device->device_id)
            ->whereBetween('ts_unix', [$at - self::BASELINE_DAYS * 86400, $from - 3600])
            ->get(['ts_unix', 'mq2_avg', 'mq2_max', 'mq135_avg', 'sound_avg', 'sound_max', 'motion_events', 'motion_s', 'vib_events', 'wifi_devices']);

        $scan = WifiScan::where('device_id', $device->device_id)->where('ts_unix', '<=', $at)
            ->orderByDesc('ts_unix')->first(['ts_unix', 'people_devices', 'device_hashes']);

        $knownHashes = WifiScan::where('device_id', $device->device_id)
            ->whereBetween('ts_unix', [$at - self::BASELINE_DAYS * 86400, $from - 3600])
            ->get(['ts_unix', 'device_hashes']);

        $feedback = InsightFeedback::where('device_id', $device->device_id)
            ->where('verdict', 'normal')
            ->where('ts_unix', '>=', $at - 14 * 86400)
            ->where('ts_unix', '<=', $at)
            ->get(['insight_code', 'ts_unix']);

        return $this->evaluate($device, $recent, $history, $scan, $prior, $knownHashes, $feedback, $at, $isHistorical);
    }

    /**
     * Evaluate an arbitrary set of readings (used both for live devices and reproducible study scenarios).
     */
    public function evaluate(
        Device $device,
        Collection $recent,
        Collection $history,
        ?WifiScan $scan = null,
        ?Collection $prior = null,
        ?Collection $scanHistory = null,
        ?Collection $normalFeedback = null,
        ?int $at = null,
        bool $isReplay = false,
    ): array {
        $at ??= time();
        $prior ??= collect();
        $scanHistory ??= collect();
        $normalFeedback ??= collect();

        $normalCounts = $this->normalFeedbackCounts($normalFeedback, $at);
        $quality = $this->quality($device, $recent, $at, $isReplay);
        $pirStuck = collect($quality['issues'])->contains(fn ($i) => $i['code'] === 'sensor_fault' && ($i['params']['sensor'] ?? '') === 'PIR Motion');
        $base = $this->baselines($device, $history);
        $knownSet = $this->knownDeviceHashes($scanHistory);

        $states = [];
        if ($recent->isNotEmpty()) {
            $states['noise'] = $this->noise($recent, $base, $quality);
            $states['occupancy'] = $this->occupancy($recent, $history, $base, $scan, $knownSet, $quality, $states['noise'], $pirStuck);
            $states['air'] = $this->air($recent, $base, $quality, $states['occupancy'], $normalCounts);
            $states['comfort'] = $this->comfort($states);
        }

        $anomalies = $recent->isNotEmpty() ? $this->anomalies($recent, $history, $at, $pirStuck) : [];
        $recommendations = $this->recommend($states, $anomalies, $quality, $prior, $base, $normalCounts);
        $readiness = $this->readiness($states, $recommendations, $quality);

        return [
            'device_id' => $device->device_id,
            'room' => $device->room,
            'at' => $at,
            'window_min' => self::WINDOW_MIN,
            'quality' => $quality,
            'baseline' => $base,
            'states' => $states,
            'readiness' => $readiness,
            'anomalies' => $anomalies,
            'recommendations' => $recommendations,
            'hitl' => [
                'normal_overrides' => $normalCounts,
                'adapted' => collect($recommendations)->contains(fn ($r) => ! empty($r['hitl_adapted'])),
            ],
            'latest' => $recent->last(),
            'recent_series' => $recent->map(fn ($r) => [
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
            ])->values()->all(),
        ];
    }

    // ------------------------------------------------------------------ data quality

    private function quality(Device $device, Collection $recent, int $at, bool $isReplay): array
    {
        $last = $recent->last();
        $age = $last ? $at - $last->ts_unix : null;
        $coverage = min(1, $recent->count() / self::WINDOW_MIN);
        $issues = [];

        $onlineLimit = (int) config('roomstudy.online_after_s', 900);
        $isOffline = $isReplay
            ? ($age === null || $age > $onlineLimit)
            : ! $device->isOnline();

        if ($isOffline) {
            $mins = $isReplay
                ? ($age !== null ? (int) round($age / 60) : null)
                : ($device->last_seen ? (int) round($device->last_seen->diffInMinutes(now(), true)) : null);
            $issues[] = ['code' => 'offline', 'params' => ['minutes' => $mins]];
        }
        if ($recent->isEmpty()) {
            $issues[] = ['code' => 'no_recent_data', 'params' => []];
        } elseif ($coverage < 0.6) {
            $issues[] = ['code' => 'gaps', 'params' => ['percent' => (int) round((1 - $coverage) * 100)]];
        }
        if ($recent->where('time_source', 'uptime')->count() > 0) {
            $issues[] = ['code' => 'clock_estimated', 'params' => []];
        }
        foreach (['mq2_avg' => 'MQ-2', 'mq135_avg' => 'MQ-135'] as $col => $name) {
            $vals = $recent->pluck($col)->filter(fn ($v) => $v !== null);
            if ($vals->count() >= 5 && ($vals->max() <= 5 || $vals->min() >= 1018)) {
                $issues[] = ['code' => 'sensor_fault', 'params' => ['sensor' => $name]];
            }
        }
        // Stuck-HIGH PIR detection: continuous 60s active every minute with zero edge transitions
        if ($recent->count() >= 5
            && $recent->every(fn ($r) => ($r->motion_s ?? 0) >= 59)
            && (int) $recent->sum('motion_events') === 0) {
            $issues[] = ['code' => 'sensor_fault', 'params' => ['sensor' => 'PIR Motion']];
        }
        if ($recent->count() >= 5 && $recent->pluck('wifi_devices')->filter(fn ($v) => $v !== null && $v >= 0)->isEmpty()) {
            $issues[] = ['code' => 'no_wifi_scan', 'params' => []];
        }

        // MQ burn-in / post-outage warmup detection (steep monotone drop right after power-on)
        $mq135Slope = $this->slope($recent, 'mq135_avg');
        if ($recent->count() >= 6 && $mq135Slope !== null && $mq135Slope <= -4.0 && ($coverage < 0.85 || ($device->uptime_s ?? 9999) < 1800)) {
            $issues[] = ['code' => 'sensor_warmup', 'params' => []];
        }

        $severeCount = count(array_filter($issues, fn ($i) => ! in_array($i['code'], ['no_wifi_scan', 'sensor_warmup'], true)));
        $warmupPenalty = collect($issues)->contains('code', 'sensor_warmup') ? 0.08 : 0.0;
        $score = max(0, min(1, $coverage - 0.15 * $severeCount - $warmupPenalty));

        return ['last_age_s' => $age, 'coverage' => round($coverage, 2), 'score' => round($score, 2), 'issues' => $issues];
    }

    // ------------------------------------------------------------------ baselines

    private function baselines(Device $device, Collection $history): array
    {
        $p = fn (string $col, float $q) => $this->percentile($history->pluck($col)->filter(fn ($v) => $v !== null && $v >= 0)->all(), $q);

        return [
            'days' => self::BASELINE_DAYS,
            'samples' => $history->count(),
            'mq135_ref' => $p('mq135_avg', 0.10) ?? $device->mq135_base,
            'mq2_ref' => $p('mq2_avg', 0.10) ?? $device->mq2_base,
            'sound_quiet' => $p('sound_max', 0.20),
            'sound_typical' => $p('sound_max', 0.50),
            'wifi_floor' => $p('wifi_devices', 0.10),
        ];
    }

    /** Hashes seen across >= 2 distinct historical days represent regular room occupants' devices. */
    private function knownDeviceHashes(Collection $scanHistory): array
    {
        $daysByHash = [];
        foreach ($scanHistory as $row) {
            $day = date('Y-m-d', (int) $row->ts_unix);
            foreach ((array) ($row->device_hashes ?? []) as $h) {
                if (is_string($h)) {
                    $daysByHash[$h][$day] = true;
                }
            }
        }

        return array_keys(array_filter($daysByHash, fn ($days) => count($days) >= 2));
    }

    private function normalFeedbackCounts(Collection $feedback, int $at): array
    {
        $hour = (int) date('G', $at);
        $counts = [];
        foreach ($feedback as $f) {
            $h = (int) date('G', (int) $f->ts_unix);
            if (abs($h - $hour) <= 2 || abs($h - $hour) >= 22) {
                $counts[$f->insight_code] = ($counts[$f->insight_code] ?? 0) + 1;
            }
        }

        return $counts;
    }

    // ------------------------------------------------------------------ occupancy (sensor fusion)

    private function occupancy(
        Collection $recent,
        Collection $history,
        array $base,
        ?WifiScan $scan,
        array $knownSet,
        array $quality,
        array $noise,
        bool $pirStuck,
    ): array {
        $n = $recent->count();
        $motionFrac = $recent->sum('motion_s') / max(1, $n * 60);
        $motionMinutes = $recent->filter(fn ($r) => ($r->motion_s ?? 0) > 0)->count();
        $motionEvents = (int) $recent->sum('motion_events');

        $quiet = $base['sound_quiet'] ?? $this->percentile($recent->pluck('sound_max')->all(), 0.2) ?? 0;
        $soundThreshold = max($quiet * 1.6, $quiet + 15);
        $soundMinutes = $recent->filter(fn ($r) => ($r->sound_max ?? 0) > $soundThreshold)->count();
        $soundFrac = $soundMinutes / max(1, $n);

        $vibTotal = (int) $recent->sum('vib_events');
        $hasVibSignal = $vibTotal >= 2 || $history->sum('vib_events') > 0;

        $wifiNow = $scan?->people_devices ?? $recent->pluck('wifi_devices')->filter(fn ($v) => $v !== null && $v >= 0)->last();
        $wifiExtra = $wifiNow !== null ? max(0, $wifiNow - (int) round($base['wifi_floor'] ?? 0)) : null;

        $scanHashes = is_array($scan?->device_hashes) ? $scan->device_hashes : [];
        $knownPresent = $scanHashes && $knownSet ? count(array_intersect($scanHashes, $knownSet)) : null;
        $newGuests = $scanHashes && $knownSet ? count(array_diff($scanHashes, $knownSet)) : null;

        // Weighted votes: skip stuck PIR so faulty hardware never locks occupancy ON
        $votes = [];
        if (! $pirStuck) {
            $votes['motion'] = ['occupied' => $motionMinutes >= 2 || $motionFrac > 0.05 || $motionEvents >= 3, 'weight' => 0.45];
        }
        $votes['sound'] = ['occupied' => $soundFrac >= 0.25, 'weight' => 0.25];
        if ($wifiExtra !== null) {
            // Before a 7-day wifi_floor is learned, require >=2 devices so 1 ambient hub doesn't force occupancy
            $wifiOccupied = $base['wifi_floor'] !== null ? $wifiExtra >= 1 : $wifiNow >= 2;
            $votes['wifi'] = ['occupied' => $wifiOccupied, 'weight' => 0.30];
        }
        if ($hasVibSignal) {
            $votes['vibration'] = ['occupied' => $vibTotal >= 2, 'weight' => 0.15];
        }

        $totalW = max(0.01, array_sum(array_column($votes, 'weight')));
        $occW = array_sum(array_map(fn ($v) => $v['occupied'] ? $v['weight'] : 0, $votes)) / $totalW;

        $state = $occW < 0.35 ? 'empty' : (($wifiExtra ?? 0) >= 4 || ($motionFrac > 0.35 && $soundFrac > 0.5) ? 'busy' : 'occupied');
        $agreement = max($occW, 1 - $occW);
        $faultFactor = $pirStuck ? 0.85 : 1.0;
        $confidence = round(max(0.05, $agreement * (0.5 + 0.5 * $quality['coverage']) * $faultFactor), 2);
        $peopleEst = $state === 'empty' ? 0 : max(1, (int) ($wifiExtra ?? 1));

        $activityMode = match (true) {
            $state === 'empty' => 'empty',
            $state === 'busy' || ($peopleEst >= 3 && $soundFrac >= 0.3) => 'meeting',
            $peopleEst <= 2 && $noise['level'] === 'quiet' && $n >= 8 && ($pirStuck || $motionFrac <= 0.5) => 'solo_focus',
            default => 'active',
        };

        return [
            'state' => $state,
            'activity_mode' => $activityMode,
            'people_estimate' => $peopleEst,
            'known_devices' => $knownPresent,
            'new_devices' => $newGuests,
            'confidence' => $confidence,
            'evidence' => array_values(array_filter([
                ! $pirStuck ? ['signal' => 'motion', 'value' => $motionMinutes, 'events' => $motionEvents, 'unit' => 'min', 'of' => $n, 'votes' => $votes['motion']['occupied']] : null,
                ['signal' => 'sound', 'value' => $soundMinutes, 'unit' => 'min', 'of' => $n, 'threshold' => (int) round($soundThreshold), 'votes' => $votes['sound']['occupied']],
                $wifiExtra !== null ? ['signal' => 'wifi', 'value' => $wifiNow, 'baseline' => (int) round($base['wifi_floor'] ?? 0), 'new_devices' => $newGuests, 'votes' => $votes['wifi']['occupied']] : null,
                $hasVibSignal ? ['signal' => 'vibration', 'value' => $vibTotal, 'votes' => $votes['vibration']['occupied']] : null,
            ])),
        ];
    }

    // ------------------------------------------------------------------ air quality

    private function air(Collection $recent, array $base, array $quality, array $occupancy, array $normalCounts): array
    {
        $mq135 = $recent->avg('mq135_avg');
        $mq135Peak = $recent->max('mq135_max') ?? $recent->max('mq135_avg');
        $mq135Last3 = $recent->slice(-3)->avg('mq135_avg');
        $ref135 = $base['mq135_ref'] ?: null;
        $ratio = $ref135 ? $mq135 / max(1, $ref135) : null;
        $trend135 = $this->slope($recent, 'mq135_avg');

        $mq2Peak = $recent->max('mq2_max');
        $mq2TailPeak = $recent->slice(-3)->max('mq2_max');
        $mq2Last3 = $recent->slice(-3)->avg('mq2_avg');
        $ref2 = $base['mq2_ref'] ?: null;
        $trend2 = $this->slope($recent, 'mq2_avg');

        // Distinguish sustained/tail gas hazard from a transient spray/aerosol spike already decaying
        $mq2TailDanger = $ref2 && $mq2TailPeak !== null && (
            ($mq2Last3 !== null && $mq2Last3 > $ref2 * 1.45 && $mq2Last3 - $ref2 > 100) ||
            ($mq2TailPeak > $ref2 * 1.5 && $mq2TailPeak - $ref2 > 120)
        );
        $mq2EarlyPeak = $ref2 && $mq2Peak !== null && $mq2Peak > $ref2 * 1.45 && $mq2Peak - $ref2 > 100;
        $mq2Decaying = $mq2Last3 !== null && $mq2Peak !== null && $mq2Last3 < $mq2Peak * 0.72 && ! $mq2TailDanger;

        $mq135SpikedAndDecaying = $ref135 && $mq135Peak !== null && $mq135Last3 !== null
            && $mq135Peak >= $ref135 * 1.28
            && $mq135Last3 <= $mq135Peak * 0.88
            && ($trend135 === null || $trend135 < -1.0);

        $aerosolLike = ! $mq2TailDanger && (($mq2EarlyPeak && $mq2Decaying) || $mq135SpikedAndDecaying);
        $gas = (bool) $mq2TailDanger || ($mq2EarlyPeak && ! $mq2Decaying);

        // HITL adaptation slightly widens tolerance if user marked ventilation/air normal for this hour
        $hitlShift = ! empty($normalCounts['ventilate']) ? 0.20 : 0.0;
        $modCut = 1.15 + $hitlShift;
        $poorCut = 1.35 + $hitlShift;

        $level = $gas ? 'danger' : ($ratio === null ? 'unknown' : ($ratio < $modCut ? 'good' : ($ratio < $poorCut ? 'moderate' : 'poor')));
        if ($aerosolLike && $level === 'good') {
            $level = 'moderate';
        }

        return [
            'level' => $level,
            'gas_alert' => $gas,
            'aerosol_like' => $aerosolLike,
            'confidence' => round(($ref135 ? 0.85 : 0.4) * (0.5 + 0.5 * $quality['coverage']), 2),
            'evidence' => array_values(array_filter([
                [
                    'signal' => 'mq135',
                    'value' => (int) round($mq135),
                    'peak' => $mq135Peak !== null ? (int) round($mq135Peak) : null,
                    'tail' => $mq135Last3 !== null ? (int) round($mq135Last3) : null,
                    'baseline' => $ref135 ? (int) round($ref135) : null,
                    'ratio' => $ratio ? round($ratio, 2) : null,
                    'trend_per_10min' => $trend135 !== null ? (int) round($trend135 * 10) : null,
                ],
                $ref2 ? [
                    'signal' => 'mq2',
                    'value' => (int) $mq2Peak,
                    'tail' => $mq2Last3 !== null ? (int) round($mq2Last3) : null,
                    'baseline' => (int) round($ref2),
                    'ratio' => round($mq2Peak / max(1, $ref2), 2),
                    'trend_per_10min' => $trend2 !== null ? (int) round($trend2 * 10) : null,
                ] : null,
            ])),
        ];
    }

    // ------------------------------------------------------------------ noise

    private function noise(Collection $recent, array $base, array $quality): array
    {
        $median = $this->percentile($recent->pluck('sound_max')->filter(fn ($v) => $v !== null)->all(), 0.5) ?? 0;
        $avgSound = $recent->avg('sound_avg') ?? 0;
        $maxSound = $recent->max('sound_max') ?? 0;
        $quiet = $base['sound_quiet'];
        $ref = $quiet ?: 20;
        $ratio = $median / max(5, $ref);
        $loudMinutes = $recent->filter(fn ($r) => ($r->sound_max ?? 0) > max($ref * 3, $ref + 60))->count();
        $spikeRatio = $avgSound > 0 ? round($maxSound / $avgSound, 1) : null;

        $level = $ratio < 1.6 ? 'quiet' : ($ratio < 3 ? 'moderate' : 'loud');

        return [
            'level' => $level,
            'loud_minutes' => $loudMinutes,
            'spike_ratio' => $spikeRatio,
            'confidence' => round(($quiet ? 0.8 : 0.45) * (0.5 + 0.5 * $quality['coverage']), 2),
            'evidence' => [[
                'signal' => 'sound',
                'value' => (int) round($median),
                'baseline' => $quiet ? (int) round($quiet) : null,
                'ratio' => round($ratio, 2),
                'loud_minutes' => $loudMinutes,
                'spike_ratio' => $spikeRatio,
            ]],
        ];
    }

    // ------------------------------------------------------------------ comfort index

    private function comfort(array $states): array
    {
        $air = ['good' => 0, 'moderate' => 18, 'poor' => 40, 'danger' => 70, 'unknown' => 5][$states['air']['level']];
        $noise = ['quiet' => 0, 'moderate' => 10, 'loud' => 25][$states['noise']['level']];
        $score = max(0, 100 - $air - $noise);

        return [
            'score' => $score,
            'level' => $score >= 80 ? 'good' : ($score >= 55 ? 'fair' : 'poor'),
            'evidence' => [
                ['signal' => 'air', 'penalty' => $air, 'level' => $states['air']['level']],
                ['signal' => 'noise', 'penalty' => $noise, 'level' => $states['noise']['level']],
            ],
        ];
    }

    // ------------------------------------------------------------------ routine anomalies

    /** Compares the last window with the same hour of the day over the previous days (z-score). */
    private function anomalies(Collection $recent, Collection $history, int $at, bool $pirStuck): array
    {
        $hour = (int) date('G', $at);
        $same = $history->filter(function ($r) use ($hour) {
            $h = (int) date('G', $r->ts_unix);

            return abs($h - $hour) <= 1 || abs($h - $hour) === 23;
        });
        $days = $same->map(fn ($r) => date('Y-m-d', $r->ts_unix))->unique()->count();
        if ($same->count() < 30 || $days < 2) {
            return [];
        }

        $metrics = $pirStuck
            ? ['sound_max' => 'noise', 'mq135_avg' => 'air']
            : ['motion_s' => 'activity', 'sound_max' => 'noise', 'mq135_avg' => 'air'];

        $out = [];
        foreach ($metrics as $col => $kind) {
            $vals = $same->pluck($col)->filter(fn ($v) => $v !== null && $v >= 0)->values()->all();
            if (count($vals) < 30) {
                continue;
            }
            $mean = array_sum($vals) / count($vals);
            $sd = sqrt(array_sum(array_map(fn ($v) => ($v - $mean) ** 2, $vals)) / count($vals));
            $now = $recent->avg($col);
            $z = ($now - $mean) / max($sd, $kind === 'activity' ? 3 : 5);
            if (abs($z) >= 2.5) {
                $out[] = [
                    'code' => $kind.'_'.($z > 0 ? 'high' : 'low'),
                    'z' => round($z, 1),
                    'value' => round($now, 1),
                    'usual' => round($mean, 1),
                    'days' => $days,
                    'confidence' => round(min(0.95, 0.5 + abs($z) / 10), 2),
                ];
            }
        }

        return $out;
    }

    // ------------------------------------------------------------------ recommendations

    private function recommend(array $states, array $anomalies, array $quality, Collection $prior, array $base, array $normalCounts): array
    {
        $recs = [];
        $q = $quality['score'];

        if (! empty($quality['issues']) && collect($quality['issues'])->whereIn('code', ['offline', 'no_recent_data', 'sensor_fault'])->isNotEmpty()) {
            $recs[] = [
                'code' => 'check_sensor',
                'severity' => 'warning',
                'confidence' => 0.9,
                'evidence' => $quality['issues'],
            ];
        }
        if (! $states) {
            return $recs;
        }

        $air = $states['air'];
        $occ = $states['occupancy'];
        $noise = $states['noise'];

        if ($air['gas_alert']) {
            $recs[] = [
                'code' => 'gas_check',
                'severity' => 'critical',
                'confidence' => round($air['confidence'], 2),
                'evidence' => $air['evidence'],
            ];
        }

        $warmupActive = collect($quality['issues'])->contains('code', 'sensor_warmup');
        if ($air['aerosol_like'] && ! $air['gas_alert']) {
            $adapted = ! empty($normalCounts['aerosol_spike']);
            if (! $adapted) {
                $recs[] = [
                    'code' => 'aerosol_spike',
                    'severity' => 'info',
                    'confidence' => round($air['confidence'] * $q, 2),
                    'evidence' => array_merge($air['evidence'], array_slice($occ['evidence'], 0, 1)),
                ];
            }
        } elseif (! $warmupActive && ($air['level'] === 'poor' || ($air['level'] === 'moderate' && $occ['state'] !== 'empty' && ($air['evidence'][0]['trend_per_10min'] ?? 0) > 5))) {
            $adapted = ! empty($normalCounts['ventilate']);
            $ev = array_merge($air['evidence'], array_slice($occ['evidence'], 0, 1));
            if ($adapted) {
                $ev[] = ['signal' => 'hitl', 'code' => 'ventilate', 'count' => $normalCounts['ventilate']];
            }
            $recs[] = [
                'code' => 'ventilate',
                'severity' => $air['level'] === 'poor' && ! $adapted ? 'warning' : 'info',
                'confidence' => round($air['confidence'] * $q, 2),
                'hitl_adapted' => $adapted,
                'evidence' => $ev,
            ];
        }

        if ($noise['level'] === 'loud' && $occ['state'] !== 'empty') {
            $adapted = ! empty($normalCounts['reduce_noise']);
            if (! $adapted) {
                $recs[] = [
                    'code' => 'reduce_noise',
                    'severity' => 'info',
                    'confidence' => round($noise['confidence'] * $q, 2),
                    'evidence' => $noise['evidence'],
                ];
            }
        }

        if ($occ['state'] === 'empty') {
            foreach ($anomalies as $a) {
                if (in_array($a['code'], ['activity_high', 'noise_high'], true) && empty($normalCounts['unexpected_activity'])) {
                    $recs[] = [
                        'code' => 'unexpected_activity',
                        'severity' => 'warning',
                        'confidence' => $a['confidence'],
                        'evidence' => [$a],
                    ];
                    break;
                }
            }

            // Recommend energy optimization only when prior hour shows people recently left
            if ($this->wasRecentlyOccupied($prior, $base) && empty($normalCounts['energy_save'])) {
                $priorMotionMin = $prior->filter(fn ($r) => ($r->motion_s ?? 0) > 0)->count();
                $recs[] = [
                    'code' => 'energy_save',
                    'severity' => 'info',
                    'confidence' => round($occ['confidence'] * $q, 2),
                    'evidence' => array_merge($occ['evidence'], [
                        ['signal' => 'prior_occupancy', 'active_minutes' => $priorMotionMin, 'window_min' => max(15, $prior->count())],
                    ]),
                ];
            }
        }

        if ($occ['state'] === 'busy' && $air['level'] !== 'good') {
            $recs[] = [
                'code' => 'crowded',
                'severity' => 'info',
                'confidence' => round($occ['confidence'] * $q, 2),
                'evidence' => $occ['evidence'],
            ];
        }

        if ($occ['activity_mode'] === 'solo_focus' && $air['level'] === 'good' && ! $air['gas_alert'] && ! $air['aerosol_like'] && empty($recs)) {
            $recs[] = [
                'code' => 'focus_mode',
                'severity' => 'ok',
                'confidence' => round(min($occ['confidence'], $noise['confidence']), 2),
                'evidence' => array_merge($occ['evidence'], $noise['evidence']),
            ];
        }

        foreach ($anomalies as $a) {
            if (! collect($recs)->contains(fn ($r) => ($r['evidence'][0]['code'] ?? null) === $a['code']) && empty($normalCounts['routine_change'])) {
                $recs[] = [
                    'code' => 'routine_change',
                    'severity' => 'info',
                    'confidence' => $a['confidence'],
                    'evidence' => [$a],
                ];
            }
        }

        if (! array_filter($recs, fn ($r) => ! in_array($r['code'], ['routine_change', 'focus_mode'], true))) {
            $recs[] = [
                'code' => 'all_good',
                'severity' => 'ok',
                'confidence' => round(min($air['confidence'], $noise['confidence']), 2),
                'evidence' => [['signal' => 'comfort', 'value' => $states['comfort']['score'], 'air' => $air['level'], 'noise' => $noise['level']]],
            ];
        }

        $rank = ['critical' => 0, 'warning' => 1, 'info' => 2, 'ok' => 3];
        usort($recs, fn ($a, $b) => $rank[$a['severity']] <=> $rank[$b['severity']]);

        return $recs;
    }

    private function wasRecentlyOccupied(Collection $prior, array $base): bool
    {
        if ($prior->count() < 10) {
            return false;
        }
        $motionActive = $prior->filter(fn ($r) => ($r->motion_s ?? 0) > 0)->count();
        $wifiFloor = (int) round($base['wifi_floor'] ?? 0);
        $wifiActive = $prior->filter(fn ($r) => ($r->wifi_devices ?? 0) > $wifiFloor)->count();

        return $motionActive >= 3 || $wifiActive >= 3;
    }

    private function readiness(array $states, array $recs, array $quality): array
    {
        if (! $states || collect($quality['issues'])->contains('code', 'offline')) {
            return ['status' => 'offline', 'score' => $states['comfort']['score'] ?? null];
        }
        $topSeverity = $recs[0]['severity'] ?? 'ok';
        $status = match ($topSeverity) {
            'critical' => 'critical',
            'warning' => 'caution',
            'info' => 'action',
            default => 'ready',
        };

        return ['status' => $status, 'score' => $states['comfort']['score']];
    }

    // ------------------------------------------------------------------ helpers

    private function percentile(array $vals, float $q): ?float
    {
        $vals = array_values(array_filter($vals, fn ($v) => $v !== null));
        if (! $vals) {
            return null;
        }
        sort($vals);
        $pos = ($q * (count($vals) - 1));
        $lo = (int) floor($pos);
        $hi = (int) ceil($pos);

        return $vals[$lo] + ($vals[$hi] - $vals[$lo]) * ($pos - $lo);
    }

    /** Least-squares slope in units per minute. */
    private function slope(Collection $rows, string $col): ?float
    {
        $pts = $rows->filter(fn ($r) => $r->$col !== null)->map(fn ($r) => [$r->ts_unix / 60, $r->$col])->values();
        $n = $pts->count();
        if ($n < 4) {
            return null;
        }
        $mx = $pts->avg(0);
        $my = $pts->avg(1);
        $num = $pts->sum(fn ($p) => ($p[0] - $mx) * ($p[1] - $my));
        $den = $pts->sum(fn ($p) => ($p[0] - $mx) ** 2);

        return $den > 0 ? $num / $den : null;
    }
}
