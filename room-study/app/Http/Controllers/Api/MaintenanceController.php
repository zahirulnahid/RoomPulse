<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browser maintenance links for FTP hosting. Both require ?token=<DEPLOY_TOKEN>;
 * without it anyone could run migrations or insert fake data into the study dataset.
 */
class MaintenanceController extends Controller
{
    /** GET /api/migrate?token=... — works before any table exists (no session/cache). */
    public function migrate(Request $request): JsonResponse
    {
        $this->gate($request);
        Artisan::call('migrate', ['--force' => true]);

        return response()->json(['ok' => true, 'output' => trim(Artisan::output())]);
    }

    /** GET /api/test-ingest?token=... — one sample reading, fw "2.2.0-test" so it can be filtered out. */
    public function testIngest(Request $request): Response
    {
        $this->gate($request);
        $key = (string) config('roomstudy.ingest_key');
        if ($key === '') {
            return response()->json(['ok' => false, 'error' => 'ROOMSTUDY_INGEST_KEY is not set in .env'], 503);
        }

        $now = time();
        $sub = Request::create('/api/v1/ingest', 'POST', [
            'device_id' => $request->query('device_id', 'test-node-01'),
            'fw' => '2.2.0-test',
            'rssi' => -55, 'up_now' => 120, 'mq2_base' => 100, 'mq135_base' => 500,
            'records' => [[
                't' => $now, 'up' => 120, 'n' => 240,
                'mq2_avg' => 105, 'mq2_max' => 112, 'mq135_avg' => 510, 'mq135_max' => 525,
                'sound_avg' => 12, 'sound_max' => 45, 'motion_events' => 2, 'motion_s' => 8,
                'vib_events' => 1, 'wifi' => 4, 'rssi' => -55,
            ]],
        ]);
        $sub->headers->set('X-Api-Key', $key);
        $sub->headers->set('Accept', 'application/json');

        return app()->handle($sub);
    }

    private function gate(Request $request): void
    {
        $expected = (string) config('roomstudy.deploy_token');
        abort_if($expected === '', 404);
        abort_unless(hash_equals($expected, (string) $request->query('token', '')), 401, 'unauthorized');
    }
}
