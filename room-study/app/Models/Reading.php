<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Reading extends Model
{
    public $timestamps = false;

    protected $guarded = ['id'];

    public const EXPORT_COLUMNS = [
        'id', 'device_id', 'room', 'ts', 'ts_unix', 'time_source', 'samples',
        'mq2_avg', 'mq2_max', 'mq135_avg', 'mq135_max', 'sound_avg', 'sound_max',
        'motion_events', 'motion_s', 'vib_events', 'wifi_devices', 'rssi',
    ];
}
