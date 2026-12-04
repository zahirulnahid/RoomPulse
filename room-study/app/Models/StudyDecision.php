<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Per-scenario participant decision used to measure objective accuracy and latency per tier. */
class StudyDecision extends Model
{
    protected $fillable = [
        'participant_code', 'tier', 'scenario_id', 'device_id',
        'selected_action', 'expected_action', 'is_correct', 'confidence', 'latency_ms', 'ts_unix',
    ];

    protected function casts(): array
    {
        return ['is_correct' => 'boolean', 'tier' => 'integer', 'confidence' => 'integer', 'latency_ms' => 'integer'];
    }
}
