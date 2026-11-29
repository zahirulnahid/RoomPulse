<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Analysis scripts: "Authorization: Bearer <ROOMSTUDY_READ_TOKEN>" (or ?token=). */
class ReadToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('roomstudy.read_token');
        $given = (string) ($request->bearerToken() ?? $request->query('token', ''));

        if ($expected === '' || ! hash_equals($expected, $given)) {
            return response()->json(['error' => 'unauthorized'], 401);
        }

        return $next($request);
    }
}
