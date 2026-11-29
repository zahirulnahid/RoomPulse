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
