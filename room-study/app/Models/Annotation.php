<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Annotation extends Model
{
    protected $fillable = ['ts', 'ts_unix', 'room', 'people', 'activity', 'note', 'user_id'];

    public const EXPORT_COLUMNS = ['id', 'ts', 'ts_unix', 'room', 'people', 'activity', 'note'];
}
