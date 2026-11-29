<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Throwable;

/**
 * POST /api/deploy   header: X-Deploy-Token: <DEPLOY_TOKEN>
 * Called by GitHub Actions after the FTP upload (FTP hosting can't run artisan itself).
 * Disabled (404) when DEPLOY_TOKEN is empty.
 */
class DeployController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $expected = (string) config('roomstudy.deploy_token');
        if ($expected === '') {
            abort(404);
        }
        if (! hash_equals($expected, (string) $request->header('X-Deploy-Token', ''))) {
            return response()->json(['ok' => false, 'error' => 'unauthorized'], 401);
        }

        $steps = [
            ['optimize:clear', []],
            ['migrate', ['--force' => true]],
            ['config:cache', []],
            ['route:cache', []],
            ['view:cache', []],
        ];
        $out = [];
        foreach ($steps as [$cmd, $args]) {
            try {
                $code = Artisan::call($cmd, $args);
                $out[] = ['command' => $cmd, 'exit' => $code, 'output' => trim(Artisan::output())];
                if ($code !== 0) {
                    return response()->json(['ok' => false, 'steps' => $out], 500);
                }
            } catch (Throwable $e) {
                $out[] = ['command' => $cmd, 'error' => $e->getMessage()];

                return response()->json(['ok' => false, 'steps' => $out], 500);
            }
        }

        return response()->json(['ok' => true, 'steps' => $out]);
    }
}
