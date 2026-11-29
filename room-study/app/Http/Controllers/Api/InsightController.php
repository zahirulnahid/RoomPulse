<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Services\RoomInsights;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** GET insights?device=node-xxxx  (or all enabled devices when device is omitted); &at=<unix> replays the past. */
class InsightController extends Controller
{
    public function __invoke(Request $request, RoomInsights $engine): JsonResponse
    {
        $at = $request->filled('at') && ctype_digit((string) $request->query('at')) ? (int) $request->query('at') : null;

        if ($request->filled('device')) {
            $device = Device::findOrFail($request->query('device'));

            return response()->json($engine->forDevice($device, $at));
        }

        return response()->json([
            'rooms' => Device::where('enabled', true)->orderBy('room')->get()
                ->map(fn (Device $d) => $engine->forDevice($d, $at))->values(),
        ]);
    }
}
