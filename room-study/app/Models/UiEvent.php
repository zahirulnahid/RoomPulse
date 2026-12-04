<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UiEvent extends Model
{
    public $timestamps = false;

    protected $fillable = ['participant_code', 'user_id', 'tier', 'scenario_id', 'event', 'target', 'payload', 'client_ms', 'ts_unix'];

    protected function casts(): array
    {
        return ['payload' => 'array'];
    }
}
