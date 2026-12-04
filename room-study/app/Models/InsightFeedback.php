<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InsightFeedback extends Model
{
    protected $table = 'insight_feedback';

    protected $fillable = ['participant_code', 'user_id', 'device_id', 'insight_code', 'severity', 'confidence',
        'verdict', 'tier', 'scenario_id', 'comment', 'snapshot', 'ts_unix'];

    protected function casts(): array
    {
        return ['snapshot' => 'array', 'confidence' => 'float'];
    }
}
