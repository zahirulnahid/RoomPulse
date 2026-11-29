<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class IngestLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['device_id', 'ip', 'status', 'records', 'message'];
}
