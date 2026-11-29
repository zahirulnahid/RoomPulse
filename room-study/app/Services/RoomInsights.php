<?php

namespace App\Services;

use App\Models\Device;
use App\Models\Reading;
use App\Models\WifiScan;
use Illuminate\Support\Collection;

/**
 * Explainable room-state inference.
 *
 * Turns raw one-minute sensor summaries into human-level states (occupancy, air, noise, comfort),
 * anomalies against the room's own routine, and recommendations. Every output carries:
 *   - evidence[]   : the signals and baselines it is based on (what a "why?" explanation shows)
 *   - confidence   : 0..1, lowered by disagreeing signals and missing data
 * Texts are NOT produced here: the UI renders codes + params in English or Bangla.
 *
 * All thresholds are relative to each room's own baseline (personal baselines), because low-cost
 * MQ/sound sensors differ per unit and drift; absolute values are not comparable across boards.
 */
class RoomInsights
{
    public const WINDOW_MIN = 15;        // "now" = last 15 minutes
    public const BASELINE_DAYS = 7;      // routine = previous 7 days

    public function forDevice(Device $device, ?int $at = null): array
    {
        $at ??= time();
        $from = $at - self::WINDOW_MIN * 60;

        $recent = Reading::where('device_id', $device->device_id)
            ->whereBetween('ts_unix', [$from, $at])->orderBy('ts_unix')->get();

        $history = Reading::where('device_id', $device->device_id)
            ->whereBetween('ts_unix', [$at - self::BASELINE_DAYS * 86400, $from - 3600])
            ->get(['ts_unix', 'mq2_avg', 'mq2_max', 'mq135_avg', 'sound_max', 'motion_s', 'wifi_devices']);

        $scan = WifiScan::where('device_id', $device->device_id)->where('ts_unix', '<=', $at)
            ->orderByDesc('ts_unix')->first(['ts_unix', 'people_devices']);

        $quality = $this->quality($device, $recent, $at);
        $base = $this->baselines($device, $history);

        $states = [];
        if ($recent->isNotEmpty()) {
            $states['occupancy'] = $this->occupancy($recent, $base, $scan, $quality);
            $states['air'] = $this->air($recent, $base, $quality);
            $states['noise'] = $this->noise($recent, $base, $quality);
            $states['comfort'] = $this->comfort($states);
        }

        $anomalies = $recent->isNotEmpty() ? $this->anomalies($recent, $history, $at) : [];

        return [
            'device_id' => $device->device_id,
            'room' => $device->room,
            'at' => $at,
            'window_min' => self::WINDOW_MIN,
            'quality' => $quality,
            'baseline' => $base,
            'states' => $states,
            'anomalies' => $anomalies,
            'recommendations' => $this->recommend($states, $anomalies, $quality),
            'latest' => $recent->last(),
        ];
    }

    // ------------------------------------------------------------------ data quality

    private function quality(Device $device, Collection $recent, int $at): array
    {
        $last = $recent->last();
        $age = $last ? $at - $last->ts_unix : null;
        $coverage = min(1, $recent->count() / self::WINDOW_MIN);
        $issues = [];

        if (! $device->isOnline()) {
            $issues[] = ['code' => 'offline', 'params' => ['minutes' => $device->last_seen ? (int) round($device->last_seen->diffInMinutes(now(), true)) : null]];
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
        if ($recent->count() >= 5 && $recent->pluck('wifi_devices')->filter(fn ($v) => $v !== null && $v >= 0)->isEmpty()) {
            $issues[] = ['code' => 'no_wifi_scan', 'params' => []];
        }

        $score = max(0, min(1, $coverage - 0.15 * count(array_filter($issues, fn ($i) => $i['code'] !== 'no_wifi_scan'))));

        return ['last_age_s' => $age, 'coverage' => round($coverage, 2), 'score' => round($score, 2), 'issues' => $issues];
    }

    // ------------------------------------------------------------------ baselines

    private function baselines(Device $device, Collection $history): array
    {
        $p = fn (string $col, float $q) => $this->percentile($history->pluck($col)->filter(fn ($v) => $v !== null && $v >= 0)->all(), $q);

        return [
            'days' => self::BASELINE_DAYS,
            'samples' => $history->count(),
            // clean-air reference: device boot baseline, or the 10th percentile of the past week
            'mq135_ref' => $p('mq135_avg', 0.10) ?? $device->mq135_base,
            'mq2_ref' => $p('mq2_avg', 0.10) ?? $device->mq2_base,
            'sound_quiet' => $p('sound_max', 0.20),
            'sound_typical' => $p('sound_max', 0.50),
            'wifi_floor' => $p('wifi_devices', 0.10),   // devices that are always there (TV, printer, router...)
        ];
    }

    // ------------------------------------------------------------------ occupancy (sensor fusion)

    private function occupancy(Collection $recent, array $base, ?WifiScan $scan, array $quality): array
    {
        $n = $recent->count();
        $motionFrac = $recent->sum('motion_s') / max(1, $n * 60);
        $motionMinutes = $recent->filter(fn ($r) => ($r->motion_s ?? 0) > 0)->count();

        $quiet = $base['sound_quiet'] ?? $this->percentile($recent->pluck('sound_max')->all(), 0.2) ?? 0;
        $soundThreshold = max($quiet * 1.6, $quiet + 15);
        $soundMinutes = $recent->filter(fn ($r) => ($r->sound_max ?? 0) > $soundThreshold)->count();
        $soundFrac = $soundMinutes / max(1, $n);

        $wifiNow = $scan?->people_devices ?? $recent->pluck('wifi_devices')->filter(fn ($v) => $v !== null && $v >= 0)->last();
        $wifiExtra = $wifiNow !== null ? max(0, $wifiNow - (int) round($base['wifi_floor'] ?? 0)) : null;

        // each signal votes; weights reflect reliability in pilot data (PIR > WiFi > sound)
        $votes = [
            'motion' => ['occupied' => $motionMinutes >= 2 || $motionFrac > 0.05, 'weight' => 0.45],
            'sound' => ['occupied' => $soundFrac >= 0.25, 'weight' => 0.25],
        ];
        if ($wifiExtra !== null) {
            $votes['wifi'] = ['occupied' => $wifiExtra >= 1, 'weight' => 0.30];
        }
        $totalW = array_sum(array_column($votes, 'weight'));
        $occW = array_sum(array_map(fn ($v) => $v['occupied'] ? $v['weight'] : 0, $votes)) / $totalW;

        $state = $occW < 0.35 ? 'empty' : (($wifiExtra ?? 0) >= 4 || ($motionFrac > 0.35 && $soundFrac > 0.5) ? 'busy' : 'occupied');
        $agreement = max($occW, 1 - $occW);                // 1 = all signals agree
        $confidence = round(max(0.05, $agreement * (0.5 + 0.5 * $quality['coverage'])), 2);

        return [
            'state' => $state,
            'people_estimate' => $state === 'empty' ? 0 : max(1, (int) ($wifiExtra ?? 1)),
            'confidence' => $confidence,
            'evidence' => array_values(array_filter([
                ['signal' => 'motion', 'value' => $motionMinutes, 'unit' => 'min', 'of' => $n, 'votes' => $votes['motion']['occupied']],
                ['signal' => 'sound', 'value' => $soundMinutes, 'unit' => 'min', 'of' => $n, 'threshold' => (int) round($soundThreshold), 'votes' => $votes['sound']['occupied']],
                $wifiExtra !== null ? ['signal' => 'wifi', 'value' => $wifiNow, 'baseline' => (int) round($base['wifi_floor'] ?? 0), 'votes' => $votes['wifi']['occupied']] : null,
            ])),
        ];
    }

    // ------------------------------------------------------------------ air quality

    private function air(Collection $recent, array $base, array $quality): array
    {
        $mq135 = $recent->avg('mq135_avg');
        $ref135 = $base['mq135_ref'] ?: null;
        $ratio = $ref135 ? $mq135 / max(1, $ref135) : null;

        $mq2Peak = $recent->max('mq2_max');
        $ref2 = $base['mq2_ref'] ?: null;
        $gas = $ref2 && $mq2Peak !== null && ($mq2Peak > $ref2 * 1.5 && $mq2Peak - $ref2 > 120);

        $level = $gas ? 'danger' : ($ratio === null ? 'unknown' : ($ratio < 1.15 ? 'good' : ($ratio < 1.35 ? 'moderate' : 'poor')));
        $trend = $this->slope($recent, 'mq135_avg');

        return [
            'level' => $level,
            'gas_alert' => $gas,
            'confidence' => round(($ref135 ? 0.85 : 0.4) * (0.5 + 0.5 * $quality['coverage']), 2),
            'evidence' => array_values(array_filter([
                ['signal' => 'mq135', 'value' => (int) round($mq135), 'baseline' => $ref135 ? (int) round($ref135) : null,
                 'ratio' => $ratio ? round($ratio, 2) : null, 'trend_per_10min' => $trend !== null ? (int) round($trend * 10) : null],
                $ref2 ? ['signal' => 'mq2', 'value' => (int) $mq2Peak, 'baseline' => (int) round($ref2), 'ratio' => round($mq2Peak / max(1, $ref2), 2)] : null,
            ])),
        ];
    }

    // ------------------------------------------------------------------ noise

    private function noise(Collection $recent, array $base, array $quality): array
    {
        $median = $this->percentile($recent->pluck('sound_max')->filter(fn ($v) => $v !== null)->all(), 0.5) ?? 0;
        $quiet = $base['sound_quiet'];
        $ref = $quiet ?: 20;
        $ratio = $median / max(5, $ref);
        $loudMinutes = $recent->filter(fn ($r) => ($r->sound_max ?? 0) > max($ref * 3, $ref + 60))->count();

        $level = $ratio < 1.6 ? 'quiet' : ($ratio < 3 ? 'moderate' : 'loud');

        return [
            'level' => $level,
            'loud_minutes' => $loudMinutes,
            'confidence' => round(($quiet ? 0.8 : 0.45) * (0.5 + 0.5 * $quality['coverage']), 2),
            'evidence' => [['signal' => 'sound', 'value' => (int) round($median), 'baseline' => $quiet ? (int) round($quiet) : null, 'ratio' => round($ratio, 2), 'loud_minutes' => $loudMinutes]],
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
    private function anomalies(Collection $recent, Collection $history, int $at): array
    {
        $hour = (int) date('G', $at);
        $same = $history->filter(function ($r) use ($hour) {
            $h = (int) date('G', $r->ts_unix);

            return abs($h - $hour) <= 1 || abs($h - $hour) === 23;
        });
        $days = $same->map(fn ($r) => date('Y-m-d', $r->ts_unix))->unique()->count();
        if ($same->count() < 30 || $days < 2) {
            return [];   // not enough routine yet: no anomaly claims (avoids false alarms in week 1)
        }

        $out = [];
        foreach (['motion_s' => 'activity', 'sound_max' => 'noise', 'mq135_avg' => 'air'] as $col => $kind) {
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

    private function recommend(array $states, array $anomalies, array $quality): array
    {
        $recs = [];
        $q = $quality['score'];

        if (! empty($quality['issues']) && collect($quality['issues'])->whereIn('code', ['offline', 'no_recent_data', 'sensor_fault'])->isNotEmpty()) {
            $recs[] = ['code' => 'check_sensor', 'severity' => 'warning', 'confidence' => 0.9,
                'evidence' => $quality['issues']];
        }
        if (! $states) {
            return $recs;
        }

        $air = $states['air'];
        $occ = $states['occupancy'];
        $noise = $states['noise'];

        if ($air['gas_alert']) {
            $recs[] = ['code' => 'gas_check', 'severity' => 'critical', 'confidence' => round($air['confidence'], 2), 'evidence' => $air['evidence']];
        }
        if ($air['level'] === 'poor' || ($air['level'] === 'moderate' && $occ['state'] !== 'empty' && ($air['evidence'][0]['trend_per_10min'] ?? 0) > 5)) {
            $recs[] = ['code' => 'ventilate', 'severity' => $air['level'] === 'poor' ? 'warning' : 'info',
                'confidence' => round($air['confidence'] * $q, 2), 'evidence' => array_merge($air['evidence'], [$occ['evidence'][0]])];
        }
        if ($noise['level'] === 'loud' && $occ['state'] !== 'empty') {
            $recs[] = ['code' => 'reduce_noise', 'severity' => 'info', 'confidence' => round($noise['confidence'] * $q, 2), 'evidence' => $noise['evidence']];
        }
        if ($occ['state'] === 'empty') {
            foreach ($anomalies as $a) {
                if (in_array($a['code'], ['activity_high', 'noise_high'], true)) {
                    $recs[] = ['code' => 'unexpected_activity', 'severity' => 'warning', 'confidence' => $a['confidence'], 'evidence' => [$a]];
                    break;
                }
            }
        }
        if ($occ['state'] === 'busy' && $air['level'] !== 'good') {
            $recs[] = ['code' => 'crowded', 'severity' => 'info', 'confidence' => round($occ['confidence'] * $q, 2), 'evidence' => $occ['evidence']];
        }
        foreach ($anomalies as $a) {
            if (! collect($recs)->contains(fn ($r) => ($r['evidence'][0]['code'] ?? null) === $a['code'])) {
                $recs[] = ['code' => 'routine_change', 'severity' => 'info', 'confidence' => $a['confidence'], 'evidence' => [$a]];
            }
        }
        if (! array_filter($recs, fn ($r) => $r['code'] !== 'routine_change')) {
            $recs[] = ['code' => 'all_good', 'severity' => 'ok', 'confidence' => round(min($air['confidence'], $noise['confidence']), 2),
                'evidence' => [['signal' => 'comfort', 'value' => $states['comfort']['score']]]];
        }

        $rank = ['critical' => 0, 'warning' => 1, 'info' => 2, 'ok' => 3];
        usort($recs, fn ($a, $b) => $rank[$a['severity']] <=> $rank[$b['severity']]);

        return $recs;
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
