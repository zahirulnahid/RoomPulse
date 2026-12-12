<?php

use App\Http\Controllers\Api\DataController;
use App\Http\Controllers\Api\InsightController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\StudyController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function () {
    Route::get('login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
});

Route::middleware('auth')->group(function () {
    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
    Route::view('mobile', 'app')->name('app');   // mobile PWA (not /app: blocked by root .htaccess)
    Route::post('logout', [AuthController::class, 'logout'])->name('logout');

    // Same read API as /api/v1, but with the dashboard login session
    Route::prefix('data')->group(function () {
        Route::get('summary', [DataController::class, 'summary']);
        Route::get('devices', [DataController::class, 'devices']);
        Route::get('readings', [DataController::class, 'readings']);
        Route::get('wifi-scans', [DataController::class, 'wifiScans']);
        Route::get('annotations', [DataController::class, 'annotations']);
        Route::get('ingest-log', [DataController::class, 'ingestLog']);
        Route::get('report', [DataController::class, 'report']);
        Route::get('export-all', [DataController::class, 'exportAll']);
        Route::get('insights', InsightController::class);
        Route::get('study', [StudyController::class, 'index']);
        Route::get('study/scenarios', [StudyController::class, 'scenarios']);
        Route::get('study/export/{table}', [StudyController::class, 'export']);
    });

    Route::post('annotations', [DashboardController::class, 'storeAnnotation']);
    Route::patch('devices/{device}', [DashboardController::class, 'updateDevice']);

    // HCI study instrumentation
    Route::prefix('study')->group(function () {
        Route::post('participants', [StudyController::class, 'storeParticipant']);
        Route::post('participants/{participant}/advance', [StudyController::class, 'advance']);
        Route::post('participants/{participant}/qualitative', [StudyController::class, 'storeQualitative']);
        Route::post('events', [StudyController::class, 'storeEvents'])->middleware('throttle:240,1');
        Route::post('decisions', [StudyController::class, 'storeDecision']);
        Route::post('feedback', [StudyController::class, 'storeFeedback']);
        Route::delete('feedback/{feedback}', [StudyController::class, 'destroyFeedback']);
        Route::post('questionnaire', [StudyController::class, 'storeQuestionnaire']);
    });
});
