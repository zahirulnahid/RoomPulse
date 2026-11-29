<?php

use App\Http\Controllers\Api\DataController;
use App\Http\Controllers\Api\DeployController;
use App\Http\Controllers\Api\IngestController;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

// Post-deploy hook: GitHub Actions (POST + X-Deploy-Token) or browser link (GET ?token=)
// Note: no throttle middleware here because CACHE_STORE=database requires the `cache` table to exist first.
Route::match(['get', 'post'], 'deploy', DeployController::class);

// Direct migration link (uses no session or cache, works before tables exist)
Route::get('migrate', function () {
    Artisan::call('migrate', ['--force' => true]);

    return response()->json([
        'ok' => true,
        'output' => trim(Artisan::output()),
    ]);
});

// Quick live test link: sends a sample reading into the dashboard
Route::get('test-ingest', function (\Illuminate\Http\Request $request) {
    $key = (string) config('roomstudy.ingest_key');
    if ($key === '') {
        return response()->json([
            'ok' => false,
            'error' => 'ROOMSTUDY_INGEST_KEY is not set in .env',
        ], 503);
    }

    $now = time();
    $sub = \Illuminate\Http\Request::create('/api/v1/ingest', 'POST', [
        'device_id' => $request->query('device_id', 'test-node-01'),
        'fw' => '2.2.0-test',
        'rssi' => -55,
        'up_now' => 120,
        'mq2_base' => 100,
        'mq135_base' => 500,
        'records' => [[
            't' => $now,
            'up' => 120,
            'n' => 240,
            'mq2_avg' => 105,
            'mq2_max' => 112,
            'mq135_avg' => 510,
            'mq135_max' => 525,
            'sound_avg' => 12,
            'sound_max' => 45,
            'motion_events' => 2,
            'motion_s' => 8,
            'vib_events' => 1,
            'wifi' => 4,
            'rssi' => -55,
        ]],
    ]);
    $sub->headers->set('X-Api-Key', $key);
    $sub->headers->set('Accept', 'application/json');

    return app()->handle($sub);
});

Route::prefix('v1')->group(function () {
    // Boards fetch live config (ingest URL, API key, hash salt, intervals) after Wi-Fi connects
    Route::get('device-config', [IngestController::class, 'config']);

    // Sensor boards push here (header X-Api-Key)
    Route::post('ingest', [IngestController::class, 'store'])
        ->middleware(['device.key', 'throttle:120,1']);

    // Read API for analysis scripts (header Authorization: Bearer <read token>)
    Route::middleware(['read.token', 'throttle:120,1'])->group(function () {
        Route::get('summary', [DataController::class, 'summary']);
        Route::get('devices', [DataController::class, 'devices']);
        Route::get('readings', [DataController::class, 'readings']);
        Route::get('wifi-scans', [DataController::class, 'wifiScans']);
        Route::get('annotations', [DataController::class, 'annotations']);
        Route::get('ingest-log', [DataController::class, 'ingestLog']);
    });
});
