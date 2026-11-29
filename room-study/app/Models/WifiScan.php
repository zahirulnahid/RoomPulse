<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WifiScan extends Model
{
    public $timestamps = false;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['device_hashes' => 'array'];
    }

    public const EXPORT_COLUMNS = ['id', 'device_id', 'room', 'ts', 'ts_unix', 'people_devices', 'total_seen', 'device_hashes'];
}
