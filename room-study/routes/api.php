<?php

use App\Http\Controllers\Api\DataController;
use App\Http\Controllers\Api\DeployController;
use App\Http\Controllers\Api\IngestController;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

// Post-deploy hook: GitHub Actions (POST + X-Deploy-Token) or browser link (GET ?token=)
Route::match(['get', 'post'], 'deploy', DeployController::class)->middleware('throttle:5,1');

// Direct migration link (uses no session, works before tables exist)
Route::get('migrate', function () {
    Artisan::call('migrate', ['--force' => true]);

    return response()->json([
        'ok' => true,
        'output' => trim(Artisan::output()),
    ]);
})->middleware('throttle:5,1');

Route::prefix('v1')->group(function () {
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
