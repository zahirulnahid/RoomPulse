<?php

namespace App\Http\Controllers;

use App\Models\Annotation;
use App\Models\Device;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class DashboardController extends Controller
{
    public function index(): View
    {
        return view('dashboard');
    }

    public function storeAnnotation(Request $request): JsonResponse
    {
        $data = $request->validate([
            'room' => ['nullable', 'string', 'max:80'],
            'people' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'activity' => ['nullable', 'string', 'max:60'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        $ts = time();
        $a = Annotation::create($data + [
            'ts' => date('Y-m-d H:i:s', $ts), 'ts_unix' => $ts, 'user_id' => $request->user()->id,
        ]);

        return response()->json(['ok' => true, 'id' => $a->id]);
    }

    public function updateDevice(Request $request, Device $device): JsonResponse
    {
        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:80'],
            'room' => ['nullable', 'string', 'max:80'],
            'enabled' => ['sometimes', 'boolean'],
        ]);
        $device->update($data);

        return response()->json(['ok' => true]);
    }
}
