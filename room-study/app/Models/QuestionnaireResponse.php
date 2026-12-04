<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QuestionnaireResponse extends Model
{
    protected $fillable = ['participant_code', 'tier', 'instrument', 'answers', 'score', 'seconds_on_tier'];

    protected function casts(): array
    {
        return ['answers' => 'array', 'score' => 'float'];
    }

    /** SUS: 10 items, 1..5. Odd items positive (x-1), even items negative (5-x); sum x 2.5 -> 0..100. */
    public static function susScore(array $a): ?float
    {
        if (count($a) !== 10) {
            return null;
        }
        $sum = 0;
        foreach (array_values($a) as $i => $v) {
            $sum += $i % 2 === 0 ? $v - 1 : 5 - $v;
        }

        return $sum * 2.5;
    }

    /** Generic mean for 1..N Likert scales (e.g., Trust 1..7, NASA-TLX 1..7, Privacy 1..7, SEQ 1..7). */
    public static function likertMean(array $a, array $reversed = [], int $max = 7): ?float
    {
        if (! $a) {
            return null;
        }
        $vals = [];
        foreach (array_values($a) as $i => $v) {
            $vals[] = in_array($i, $reversed, true) ? $max + 1 - $v : $v;
        }

        return round(array_sum($vals) / count($vals), 2);
    }
}
