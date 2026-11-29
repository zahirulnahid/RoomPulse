<?php

namespace App\Http\Middleware;

use App\Models\IngestLog;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Sensor boards must send "X-Api-Key: <ROOMSTUDY_INGEST_KEY>". */
class DeviceApiKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('roomstudy.ingest_key');
        $given = (string) $request->header('X-Api-Key', '');

        if ($expected === '' || ! hash_equals($expected, $given)) {
            IngestLog::create([
                'device_id' => substr((string) $request->input('device_id'), 0, 40) ?: null,
                'ip' => $request->ip(),
                'status' => 401,
                'message' => 'bad api key',
            ]);

            return response()->json(['ok' => false, 'error' => 'bad api key'], 401);
        }

        return $next($request);
    }
}
