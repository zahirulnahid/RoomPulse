<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Device extends Model
{
    protected $primaryKey = 'device_id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'device_id', 'name', 'room', 'mac', 'mac_hash', 'fw', 'ip', 'enabled',
        'first_seen', 'last_seen', 'last_rssi', 'uptime_s', 'mq2_base', 'mq135_base',
    ];

    protected $hidden = ['mac'];

    protected $attributes = ['enabled' => true];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'first_seen' => 'datetime',
            'last_seen' => 'datetime',
        ];
    }

    public function readings(): HasMany
    {
        return $this->hasMany(Reading::class, 'device_id', 'device_id');
    }

    public function wifiScans(): HasMany
    {
        return $this->hasMany(WifiScan::class, 'device_id', 'device_id');
    }

    public function isOnline(): bool
    {
        return $this->last_seen && $this->last_seen->diffInSeconds(now(), true) < config('roomstudy.online_after_s');
    }

    public static function hashMac(string $mac): string
    {
        $mac = strtolower(str_replace('-', ':', trim($mac)));

        return substr(hash('sha256', config('roomstudy.hash_salt').$mac), 0, 12);
    }
}
