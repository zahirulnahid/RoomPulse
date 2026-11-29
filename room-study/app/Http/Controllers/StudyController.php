<?php

namespace App\Http\Controllers;

use App\Models\InsightFeedback;
use App\Models\QuestionnaireResponse;
use App\Models\StudyParticipant;
use App\Models\UiEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Within-subject study of 4 interface tiers:
 *   1 Raw data · 2 Summary states · 3 Recommendation · 4 Recommendation + explanation
 * Order per participant follows a balanced Latin square; after each tier the participant answers
 * SUS + trust + understanding questionnaires. All interactions are logged for behavioural measures.
 */
class StudyController extends Controller
{
    public const TRUST_REVERSED = [4, 5];   // item indexes that measure distrust

    public function index(): JsonResponse
    {
        $participants = StudyParticipant::orderBy('id')->get();
        $q = QuestionnaireResponse::all();

        $byTier = [];
        foreach ([1, 2, 3, 4] as $tier) {
            $rows = $q->where('tier', $tier);
            $fb = InsightFeedback::where('tier', $tier)->get();
            $byTier[] = [
                'tier' => $tier,
                'n' => $rows->where('instrument', 'sus')->count(),
                'sus' => $this->stats($rows->where('instrument', 'sus')->pluck('score')),
                'trust' => $this->stats($rows->where('instrument', 'trust')->pluck('score')),
                'understanding' => $this->stats($rows->where('instrument', 'understanding')->pluck('score')),
                'seconds' => $this->stats($rows->where('instrument', 'sus')->pluck('seconds_on_tier')),
                'feedback' => [
                    'total' => $fb->count(),
                    'correct' => $fb->where('verdict', 'correct')->count(),
                    'wrong' => $fb->where('verdict', 'wrong')->count(),
                    'normal' => $fb->where('verdict', 'normal')->count(),
                ],
                'explain_opens' => UiEvent::where('tier', $tier)->where('event', 'explain_open')->count(),
            ];
        }

        return response()->json([
            'participants' => $participants,
            'by_tier' => $byTier,
            'counts' => [
                'events' => UiEvent::count(),
                'feedback' => InsightFeedback::count(),
                'questionnaires' => QuestionnaireResponse::count(),
            ],
        ]);
    }

    public function storeParticipant(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['nullable', 'string', 'max:20', 'regex:/^[A-Za-z0-9_-]+$/', 'unique:study_participants,code'],
            'group' => ['nullable', 'string', 'max:40'],
            'language' => ['nullable', 'in:en,bn'],
            'consent' => ['accepted'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $p = DB::transaction(function () use ($data) {
            $code = $data['code'] ?? sprintf('P%02d', StudyParticipant::count() + 1);
            while (StudyParticipant::where('code', $code)->exists()) {
                $code .= 'x';
            }

            return StudyParticipant::create([
                'code' => $code,
                'tier_order' => StudyParticipant::nextOrder(),
                'language' => $data['language'] ?? 'en',
                'group' => $data['group'] ?? null,
                'notes' => $data['notes'] ?? null,
                'consent' => true,
                'started_at' => now(),
            ]);
        });

        return response()->json($p, 201);
    }

    public function advance(StudyParticipant $participant): JsonResponse
    {
        if ($participant->completed_at) {
            return response()->json($participant);
        }
        $next = $participant->current_step + 1;
        $participant->update($next >= count($participant->tier_order)
            ? ['current_step' => count($participant->tier_order), 'completed_at' => now()]
            : ['current_step' => $next]);

        return response()->json($participant->fresh());
    }

    public function storeEvents(Request $request): JsonResponse
    {
        $data = $request->validate([
            'events' => ['required', 'array', 'max:200'],
            'events.*.event' => ['required', 'string', 'max:40'],
            'events.*.target' => ['nullable', 'string', 'max:80'],
            'events.*.tier' => ['nullable', 'integer', 'between:1,4'],
            'events.*.participant_code' => ['nullable', 'string', 'max:20'],
            'events.*.client_ms' => ['nullable', 'integer'],
            'events.*.payload' => ['nullable', 'array'],
        ]);
        $uid = $request->user()->id;
        $now = time();
        $rows = array_map(fn ($e) => [
            'participant_code' => $e['participant_code'] ?? null,
            'user_id' => $uid,
            'tier' => $e['tier'] ?? null,
            'event' => $e['event'],
            'target' => $e['target'] ?? null,
            'payload' => isset($e['payload']) ? json_encode($e['payload']) : null,
            'client_ms' => $e['client_ms'] ?? null,
            'ts_unix' => $now,
        ], $data['events']);
        UiEvent::insert($rows);

        return response()->json(['ok' => true, 'stored' => count($rows)]);
    }

    public function storeFeedback(Request $request): JsonResponse
    {
        $data = $request->validate([
            'device_id' => ['required', 'string', 'max:40'],
            'insight_code' => ['required', 'string', 'max:40'],
            'severity' => ['nullable', 'string', 'max:10'],
            'confidence' => ['nullable', 'numeric', 'between:0,1'],
            'verdict' => ['required', 'in:correct,wrong,normal'],
            'tier' => ['nullable', 'integer', 'between:1,4'],
            'participant_code' => ['nullable', 'string', 'max:20'],
            'comment' => ['nullable', 'string', 'max:500'],
            'snapshot' => ['nullable', 'array'],
        ]);
        $fb = InsightFeedback::create($data + ['user_id' => $request->user()->id, 'ts_unix' => time()]);

        return response()->json(['ok' => true, 'id' => $fb->id]);
    }

    public function storeQuestionnaire(Request $request): JsonResponse
    {
        $data = $request->validate([
            'participant_code' => ['required', 'exists:study_participants,code'],
            'tier' => ['required', 'integer', 'between:1,4'],
            'instrument' => ['required', 'in:sus,trust,understanding'],
            'answers' => ['required', 'array', 'min:1', 'max:20'],
            'answers.*' => ['required', 'integer', 'between:1,7'],
            'seconds_on_tier' => ['nullable', 'integer', 'min:0'],
        ]);

        $score = match ($data['instrument']) {
            'sus' => QuestionnaireResponse::susScore($data['answers']),
            'trust' => QuestionnaireResponse::likertMean($data['answers'], self::TRUST_REVERSED, 7),
            'understanding' => QuestionnaireResponse::likertMean($data['answers'], [], 7),
        };
        if ($data['instrument'] === 'sus' && $score === null) {
            return response()->json(['message' => 'SUS needs exactly 10 answers'], 422);
        }

        $r = QuestionnaireResponse::updateOrCreate(
            ['participant_code' => $data['participant_code'], 'tier' => $data['tier'], 'instrument' => $data['instrument']],
            ['answers' => $data['answers'], 'score' => $score, 'seconds_on_tier' => $data['seconds_on_tier'] ?? null],
        );

        return response()->json(['ok' => true, 'score' => $r->score]);
    }

    /** CSV export of a study table (long format, ready for R / SPSS / pandas). */
    public function export(string $table): StreamedResponse
    {
        $allowed = ['study_participants', 'ui_events', 'insight_feedback', 'questionnaire_responses'];
        abort_unless(in_array($table, $allowed, true), 404);

        return response()->streamDownload(function () use ($table) {
            $out = fopen('php://output', 'w');
            $first = true;
            foreach (DB::table($table)->orderBy('id')->cursor() as $row) {
                $row = (array) $row;
                if ($first) {
                    fputcsv($out, array_keys($row));
                    $first = false;
                }
                fputcsv($out, $row);
            }
            fclose($out);
        }, $table.'_'.date('Ymd_His').'.csv', ['Content-Type' => 'text/csv; charset=utf-8']);
    }

    private function stats($values): ?array
    {
        $v = collect($values)->filter(fn ($x) => $x !== null)->map(fn ($x) => (float) $x)->values();
        if ($v->isEmpty()) {
            return null;
        }
        $mean = $v->avg();
        $sd = $v->count() > 1 ? sqrt($v->sum(fn ($x) => ($x - $mean) ** 2) / ($v->count() - 1)) : 0;

        return ['mean' => round($mean, 2), 'sd' => round($sd, 2), 'n' => $v->count()];
    }
}
