<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Models\IngestLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * POST /api/v1/ingest  — sensor boards push a batch every 10 minutes.
 *
 * {
 *   "device_id": "node-10851f", "mac": "e0:98:06:10:85:1f", "fw": "2.0.0",
 *   "rssi": -58, "up_now": 3600, "mq2_base": 100, "mq135_base": 512,
 *   "records": [{ "t": 1795929940, "up": 3540, "n": 240, "mq2_avg": 102, "mq2_max": 110,
 *                 "mq135_avg": 515, "mq135_max": 520, "sound_avg": 4, "sound_max": 37,
 *                 "motion_events": 2, "motion_s": 11, "vib_events": 0, "wifi": 3, "rssi": -57 }],
 *   "scan": { "t": 1795929800, "up": 3400, "total": 4, "hashes": ["a1b2c3d4e5f6"] }
 * }
 * "t" = unix time from NTP, or 0 when the board has no clock yet (then derived from uptime).
 */
class IngestController extends Controller
{
    private const RECORD_FIELDS = [
        'mq2_avg', 'mq2_max', 'mq135_avg', 'mq135_max', 'sound_avg', 'sound_max',
        'motion_events', 'motion_s', 'vib_events', 'rssi',
    ];

    /**
     * GET /api/v1/device-config?device_id=node-xxxxxx — boards fetch server URL, key, salt, and intervals on boot.
     */
    public function config(Request $request): JsonResponse
    {
        $data = $request->validate([
            'device_id' => ['required', 'string', 'regex:/^[A-Za-z0-9_-]{1,40}$/'],
        ]);

        $ingestKey = (string) config('roomstudy.ingest_key');
        if ($ingestKey === '') {
            return $this->fail($request, (string) $data['device_id'], 503, 'ingest key not configured on server');
        }

        $deviceId = $data['device_id'];
        $device = Device::find($deviceId);
        if (! $device && ! config('roomstudy.auto_register')) {
            return $this->fail($request, $deviceId, 403, 'unknown device (auto-register is off)');
        }
        if ($device && ! $device->enabled) {
            return $this->fail($request, $deviceId, 403, 'device disabled');
        }

        IngestLog::create([
            'device_id' => $deviceId,
            'ip' => $request->ip(),
            'status' => 200,
            'message' => 'device-config fetched',
        ]);

        return response()->json([
            'ok' => true,
            'device_id' => $deviceId,
            'ingest_url' => url('/api/v1/ingest'),
            'ingest_key' => $ingestKey,
            'hash_salt' => (string) config('roomstudy.hash_salt', 'hci-room-study-2026'),
            'record_interval_s' => 60,
            'push_interval_s' => 600,
            'scan_interval_s' => 300,
        ] + array_merge(
            (array) config('roomstudy.default_channels', []),
            (array) config("roomstudy.channels.$deviceId", []),
        ));
    }

    public function store(Request $request): JsonResponse
    {
        $max = config('roomstudy.max_records');
        $data = $request->validate([
            'device_id' => ['required', 'string', 'regex:/^[A-Za-z0-9_-]{1,40}$/'],
            'mac' => ['nullable', 'string', 'regex:/^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/'],
            'fw' => ['nullable', 'string', 'max:20'],
            'rssi' => ['nullable', 'integer'],
            'up_now' => ['nullable', 'integer', 'min:0'],
            'mq2_base' => ['nullable', 'integer'],
            'mq135_base' => ['nullable', 'integer'],
            'records' => ['present', 'array', "max:$max"],
            'records.*' => ['array'],
            'records.*.t' => ['nullable', 'integer'],
            'records.*.up' => ['nullable', 'integer'],
            'scan' => ['nullable', 'array'],
            'scan.total' => ['nullable', 'integer'],
            'scan.hashes' => ['nullable', 'array', 'max:254'],
        ]);

        // validate() keeps only fields that have rules, so take the full records/scan from the input
        $data['records'] = array_values(array_filter($request->input('records', []), 'is_array'));
        $data['scan'] = is_array($request->input('scan')) ? $request->input('scan') : null;

        $now = time();
        $deviceId = $data['device_id'];
        $mac = isset($data['mac']) ? strtolower(str_replace('-', ':', $data['mac'])) : null;

        // ---- Register / update the board ----
        $device = Device::find($deviceId);
        if (! $device) {
            if (! config('roomstudy.auto_register')) {
                return $this->fail($request, $deviceId, 403, 'unknown device (auto-register is off)');
            }
            $device = Device::create(['device_id' => $deviceId, 'name' => $deviceId, 'first_seen' => now()]);
        }
        if (! $device->enabled) {
            return $this->fail($request, $deviceId, 403, 'device disabled');
        }

        $device->fill([
            'mac' => $mac,
            'mac_hash' => $mac ? Device::hashMac($mac) : null,
            'fw' => $data['fw'] ?? null,
            'ip' => $request->ip(),
            'last_seen' => now(),
            'last_rssi' => $data['rssi'] ?? null,
            'uptime_s' => $data['up_now'] ?? null,
            'mq2_base' => $data['mq2_base'] ?? null,
            'mq135_base' => $data['mq135_base'] ?? null,
        ])->save();

        $room = $device->room;
        $upNow = (int) ($data['up_now'] ?? 0);

        // NTP time if plausible, otherwise "now minus how long ago (by uptime)"
        $toTime = function (array $r) use ($now, $upNow): array {
            $t = (int) ($r['t'] ?? 0);
            if ($t > 1600000000 && $t <= $now + 300) {
                return [$t, 'ntp'];
            }

            return [$now - max(0, $upNow - (int) ($r['up'] ?? $upNow)), 'uptime'];
        };

        // ---- WiFi scan: other sensor boards are not people ----
        $sensorHashes = Device::whereNotNull('mac_hash')->pluck('mac_hash')->all();
        $sensorsSeen = 0;
        if (! empty($data['scan']['hashes'])) {
            $hashes = array_values(array_filter($data['scan']['hashes'],
                fn ($h) => is_string($h) && preg_match('/^[0-9a-f]{12}$/', $h)));
            $sensorsSeen = count(array_intersect($hashes, $sensorHashes));
            $people = array_values(array_diff($hashes, $sensorHashes));
            [$ts] = $toTime($data['scan']);
            DB::table('wifi_scans')->insertOrIgnore([
                'device_id' => $deviceId, 'room' => $room,
                'ts' => date('Y-m-d H:i:s', $ts), 'ts_unix' => $ts,
                'people_devices' => count($people),
                'total_seen' => (int) ($data['scan']['total'] ?? count($hashes)),
                'device_hashes' => json_encode($people),
            ]);
        }

        // ---- Readings (duplicates from a retried push are skipped) ----
        $rows = [];
        $receivedAt = now()->format('Y-m-d H:i:s');
        foreach ($data['records'] as $r) {
            [$ts, $src] = $toTime($r);
            $row = [
                'device_id' => $deviceId, 'room' => $room,
                'ts' => date('Y-m-d H:i:s', $ts), 'ts_unix' => $ts, 'time_source' => $src,
                'samples' => $this->int($r, 'n'), 'received_at' => $receivedAt,
            ];
            foreach (self::RECORD_FIELDS as $f) {
                $row[$f] = $this->int($r, $f);
            }
            $wifi = $this->int($r, 'wifi');
            $row['wifi_devices'] = $wifi !== null && $wifi >= 0 ? max(0, $wifi - $sensorsSeen) : null;
            $rows[] = $row;
        }
        $inserted = 0;
        foreach (array_chunk($rows, 100) as $chunk) {
            $inserted += DB::table('readings')->insertOrIgnore($chunk);
        }

        $dupes = count($rows) - $inserted;
        IngestLog::create([
            'device_id' => $deviceId, 'ip' => $request->ip(), 'status' => 200,
            'records' => $inserted, 'message' => $dupes ? "$dupes duplicate(s) skipped" : null,
        ]);

        return response()->json([
            'ok' => true,
            'device_id' => $deviceId,
            'room' => $room,
            'received' => count($rows),
            'inserted' => $inserted,
            'server_time' => $now,
        ]);
    }

    private function int(array $r, string $k): ?int
    {
        return isset($r[$k]) && is_numeric($r[$k]) ? (int) $r[$k] : null;
    }

    private function fail(Request $request, string $deviceId, int $code, string $msg): JsonResponse
    {
        IngestLog::create(['device_id' => $deviceId, 'ip' => $request->ip(), 'status' => $code, 'message' => $msg]);

        return response()->json(['ok' => false, 'error' => $msg], $code);
    }
}
