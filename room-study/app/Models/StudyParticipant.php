<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudyParticipant extends Model
{
    protected $fillable = [
        'code', 'tier_order', 'current_step', 'language', 'group',
        'age_group', 'tech_level', 'living_context', 'notes', 'qualitative_feedback',
        'consent', 'started_at', 'completed_at',
    ];

    /** Balanced Latin square (Williams design) for 4 conditions: controls order + carry-over effects. */
    public const LATIN_SQUARE = [[1, 2, 4, 3], [2, 3, 1, 4], [3, 4, 2, 1], [4, 1, 3, 2]];

    protected function casts(): array
    {
        return [
            'tier_order' => 'array',
            'qualitative_feedback' => 'array',
            'consent' => 'boolean',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'code';
    }

    public static function nextOrder(): array
    {
        return self::LATIN_SQUARE[self::count() % 4];
    }

    public function currentTier(): ?int
    {
        return $this->tier_order[$this->current_step] ?? null;
    }
}
