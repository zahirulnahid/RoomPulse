<?php

use App\Http\Controllers\Api\DataController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function () {
    Route::get('login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
});

Route::middleware('auth')->group(function () {
    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
    Route::post('logout', [AuthController::class, 'logout'])->name('logout');

    // Same read API as /api/v1, but with the dashboard login session
    Route::prefix('data')->group(function () {
        Route::get('summary', [DataController::class, 'summary']);
        Route::get('devices', [DataController::class, 'devices']);
        Route::get('readings', [DataController::class, 'readings']);
        Route::get('wifi-scans', [DataController::class, 'wifiScans']);
        Route::get('annotations', [DataController::class, 'annotations']);
        Route::get('ingest-log', [DataController::class, 'ingestLog']);
    });

    Route::post('annotations', [DashboardController::class, 'storeAnnotation']);
    Route::patch('devices/{device}', [DashboardController::class, 'updateDevice']);
});
