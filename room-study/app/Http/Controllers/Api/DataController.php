<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Annotation;
use App\Models\Device;
use App\Models\IngestLog;
use App\Models\Reading;
use App\Models\WifiScan;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Read API (used by the dashboard and by analysis scripts).
 *
 * Common query parameters:
 *   device=node-10851f   room=Lab 304
 *   from / to            unix seconds or date text ("2026-11-29 14:00"); default = last 24 h
 *   limit                default 5000, max 100000 (ignored for CSV)
 *   format=csv           download as CSV
 */
class DataController extends Controller
{
    public function summary(): JsonResponse
    {
        $devices = Device::orderBy('room')->orderBy('device_id')->get()->map(function (Device $d) {
            $latest = Reading::where('device_id', $d->device_id)->orderByDesc('ts_unix')->first();
            $scan = WifiScan::where('device_id', $d->device_id)->orderByDesc('ts_unix')
                ->first(['ts_unix', 'people_devices', 'total_seen']);

            return array_merge($d->toArray(), [
                'last_seen_unix' => $d->last_seen?->timestamp,
                'online' => $d->isOnline(),
                'latest' => $latest,
                'scan' => $scan,
            ]);
        });

        return response()->json([
            'server_time' => time(),
            'devices' => $devices,
            'counts' => [
                'readings' => Reading::count(),
                'wifi_scans' => WifiScan::count(),
                'annotations' => Annotation::count(),
            ],
        ]);
    }

    public function devices(Request $request): JsonResponse|StreamedResponse
    {
        $q = Device::query()->orderBy('device_id')->select([
            'device_id', 'name', 'room', 'mac_hash', 'fw', 'enabled', 'first_seen', 'last_seen',
            'last_rssi', 'uptime_s', 'mq2_base', 'mq135_base',
        ]);

        return $request->query('format') === 'csv'
            ? $this->csv('devices', $q)
            : response()->json(['rows' => $q->get()]);
    }

    public function readings(Request $request): JsonResponse|StreamedResponse
    {
        return $this->timeSeries($request, Reading::query(), Reading::EXPORT_COLUMNS, 'readings');
    }

    public function wifiScans(Request $request): JsonResponse|StreamedResponse
    {
        return $this->timeSeries($request, WifiScan::query(), WifiScan::EXPORT_COLUMNS, 'wifi_scans');
    }

    public function annotations(Request $request): JsonResponse|StreamedResponse
    {
        return $this->timeSeries($request, Annotation::query(), Annotation::EXPORT_COLUMNS, 'annotations', false);
    }

    public function ingestLog(Request $request): JsonResponse
    {
        return response()->json([
            'rows' => IngestLog::orderByDesc('id')->limit(min(500, (int) $request->query('limit', 100)))->get(),
        ]);
    }

    public function report(Request $request): \Illuminate\View\View
    {
        $to = $this->parseTime($request->query('to'), time());
        $from = $this->parseTime($request->query('from'), $to - 86400);
        $deviceId = $request->query('device');
        $device = $deviceId ? Device::find($deviceId) : Device::orderBy('device_id')->first();

        $readings = Reading::query()
            ->when($device, fn (Builder $q) => $q->where('device_id', $device->device_id))
            ->whereBetween('ts_unix', [$from, $to])
            ->orderBy('ts_unix')
            ->limit(2000)
            ->get();

        $annotations = Annotation::query()
            ->when($device?->room, fn (Builder $q) => $q->where('room', $device->room))
            ->whereBetween('ts_unix', [$from, $to])
            ->orderBy('ts_unix')
            ->get();

        return view('report', compact('device', 'readings', 'annotations', 'from', 'to'));
    }

    /**
     * One ZIP with every table as CSV: all devices, all time.
     * Sensor tables + study tables (whatever exists), plus a short README.
     */
    public function exportAll(): \Symfony\Component\HttpFoundation\BinaryFileResponse
    {
        abort_unless(class_exists(\ZipArchive::class), 500, 'PHP zip extension is not installed on the server');
        @set_time_limit(300);

        $tables = [
            'devices', 'readings', 'wifi_scans', 'annotations', 'ingest_logs',
            'study_participants', 'study_decisions', 'questionnaire_responses', 'insight_feedback', 'ui_events',
        ];
        $order = ['readings' => 'ts_unix', 'wifi_scans' => 'ts_unix', 'annotations' => 'ts_unix', 'ui_events' => 'id', 'ingest_logs' => 'id'];

        $path = tempnam(sys_get_temp_dir(), 'rp_export_');
        $zip = new \ZipArchive;
        $zip->open($path, \ZipArchive::OVERWRITE);

        $counts = [];
        foreach ($tables as $table) {
            if (! \Illuminate\Support\Facades\Schema::hasTable($table)) {
                continue;
            }
            $csv = fopen('php://temp', 'w+');
            $q = \Illuminate\Support\Facades\DB::table($table);
            $q = isset($order[$table])
                ? $q->orderBy($order[$table])
                : $q->orderBy(\Illuminate\Support\Facades\Schema::hasColumn($table, 'id') ? 'id' : \Illuminate\Support\Facades\Schema::getColumnListing($table)[0]);
            $n = 0;
            foreach ($q->cursor() as $row) {
                $row = (array) $row;
                if ($n === 0) {
                    fputcsv($csv, array_keys($row));
                }
                fputcsv($csv, $row);
                $n++;
            }
            if ($n === 0) {
                fputcsv($csv, \Illuminate\Support\Facades\Schema::getColumnListing($table));
            }
            rewind($csv);
            $zip->addFromString($table.'.csv', stream_get_contents($csv));
            fclose($csv);
            $counts[$table] = $n;
        }

        $readme = "RoomPulse full data export\n"
            .'Exported: '.date('Y-m-d H:i:s T')."\n"
            ."All devices, all time. Timestamps (ts_unix) are Unix seconds (UTC).\n"
            ."WiFi device MACs are anonymised (salted SHA-256, 12 hex chars).\n\n"
            ."Rows per file:\n";
        foreach ($counts as $t => $n) {
            $readme .= sprintf("  %-26s %d\n", $t.'.csv', $n);
        }
        $zip->addFromString('README.txt', $readme);
        $zip->close();

        return response()->download($path, 'roompulse_all_'.date('Ymd_His').'.zip', ['Content-Type' => 'application/zip'])
            ->deleteFileAfterSend(true);
    }

    private function timeSeries(Request $request, Builder $q, array $cols, string $name, bool $hasDevice = true): JsonResponse|StreamedResponse
    {
        $to = $this->parseTime($request->query('to'), time());
        $from = $this->parseTime($request->query('from'), $to - 86400);

        $q->select($cols)->whereBetween('ts_unix', [$from, $to])->orderBy('ts_unix');
        if ($hasDevice && $request->filled('device')) {
            $q->where('device_id', $request->query('device'));
        }
        if ($request->filled('room')) {
            $q->where('room', $request->query('room'));
        }

        if ($request->query('format') === 'csv') {
            return $this->csv($name, $q);
        }

        $limit = max(1, min(100000, (int) $request->query('limit', 5000)));

        return response()->json(['from' => $from, 'to' => $to, 'rows' => $q->limit($limit)->get()]);
    }

    private function parseTime(mixed $v, int $default): int
    {
        if ($v === null || $v === '') {
            return $default;
        }
        if (ctype_digit((string) $v)) {
            return (int) $v;
        }
        $t = strtotime((string) $v);

        return $t === false ? $default : $t;
    }

    private function csv(string $name, Builder $q): StreamedResponse
    {
        $file = $name.'_'.date('Ymd_His').'.csv';

        return response()->streamDownload(function () use ($q) {
            $out = fopen('php://output', 'w');
            $first = true;
            foreach ($q->toBase()->cursor() as $row) {
                $row = (array) $row;
                if ($first) {
                    fputcsv($out, array_keys($row));
                    $first = false;
                }
                fputcsv($out, $row);
            }
            fclose($out);
        }, $file, ['Content-Type' => 'text/csv; charset=utf-8']);
    }
}
