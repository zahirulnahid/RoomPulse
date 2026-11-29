<?php

use App\Http\Controllers\Api\DataController;
use App\Http\Controllers\Api\DeployController;
use App\Http\Controllers\Api\IngestController;
use App\Http\Controllers\Api\InsightController;
use App\Http\Controllers\Api\MaintenanceController;
use Illuminate\Support\Facades\Route;

// Post-deploy hook: GitHub Actions (POST + X-Deploy-Token) or browser link (GET ?token=)
// Note: no throttle middleware here because CACHE_STORE=database requires the `cache` table to exist first.
Route::match(['get', 'post'], 'deploy', DeployController::class);

// Maintenance links for FTP hosting, both need ?token=<DEPLOY_TOKEN> (see MaintenanceController)
Route::get('migrate', [MaintenanceController::class, 'migrate']);
Route::get('test-ingest', [MaintenanceController::class, 'testIngest']);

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
        Route::get('insights', InsightController::class);
    });
});
