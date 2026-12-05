<?php

namespace App\Http\Controllers;

use App\Models\InsightFeedback;
use App\Models\QuestionnaireResponse;
use App\Models\StudyDecision;
use App\Models\StudyParticipant;
use App\Models\UiEvent;
use App\Services\StudyScenarios;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Within-subject study of 4 interface tiers:
 *   1 Raw data · 2 Summary states · 3 Advice · 4 Advice + explanation
 * Order per participant follows a balanced Latin square; participants complete reproducible
 * room vignettes (measuring accuracy & decision latency across all 4 tiers), then submit
 * SEQ + SUS + Jian Trust + Clarity + NASA-TLX workload + Perceived Privacy questionnaires.
 */
class StudyController extends Controller
{
    public const TRUST_REVERSED = [4, 5];   // item indexes that measure distrust

    public function index(): JsonResponse
    {
        $participants = StudyParticipant::orderBy('id')->get();
        $q = QuestionnaireResponse::all();
        $decisions = StudyDecision::all();
        $feedback = InsightFeedback::all();

        $byTier = [];
        foreach ([1, 2, 3, 4] as $tier) {
            $rows = $q->where('tier', $tier);
            $fb = $feedback->where('tier', $tier);
            $dec = $decisions->where('tier', $tier);
            $decTotal = $dec->count();
            $decCorrect = $dec->where('is_correct', true)->count();
            $s3 = $dec->where('scenario_id', 'air_freshener_false_alarm');
            $s6 = $dec->where('scenario_id', 'pir_stuck_fault');

            $byTier[] = [
                'tier' => $tier,
                'n' => $rows->where('instrument', 'sus')->count(),
                'sus' => $this->stats($rows->where('instrument', 'sus')->pluck('score')),
                'trust' => $this->stats($rows->where('instrument', 'trust')->pluck('score')),
                'understanding' => $this->stats($rows->where('instrument', 'understanding')->pluck('score')),
                'workload' => $this->stats($rows->where('instrument', 'workload')->pluck('score')),
                'privacy' => $this->stats($rows->where('instrument', 'privacy')->pluck('score')),
                'seq' => $this->stats($rows->where('instrument', 'seq')->pluck('score')),
                'seconds' => $this->stats($rows->where('instrument', 'sus')->pluck('seconds_on_tier')),
                'decisions' => [
                    'total' => $decTotal,
                    'correct' => $decCorrect,
                    'accuracy_pct' => $decTotal > 0 ? round(($decCorrect / $decTotal) * 100, 1) : null,
                    'false_alarm_accuracy_pct' => $s3->count() > 0 ? round(($s3->where('is_correct', true)->count() / $s3->count()) * 100, 1) : null,
                    'fault_accuracy_pct' => $s6->count() > 0 ? round(($s6->where('is_correct', true)->count() / $s6->count()) * 100, 1) : null,
                    'over_reliance' => $dec->whereIn('scenario_id', ['air_freshener_false_alarm', 'pir_stuck_fault'])->where('is_correct', false)->count(),
                    'latency_ms' => $this->stats($dec->pluck('latency_ms')),
                ],
                'feedback' => [
                    'total' => $fb->count(),
                    'correct' => $fb->where('verdict', 'correct')->count(),
                    'wrong' => $fb->where('verdict', 'wrong')->count(),
                    'normal' => $fb->where('verdict', 'normal')->count(),
                ],
                'explain_opens' => UiEvent::where('tier', $tier)->where('event', 'explain_open')->count(),
            ];
        }

        $thematic = [];
        foreach ($participants as $p) {
            foreach ($p->qualitative_feedback['thematic_codes'] ?? [] as $item) {
                $theme = trim((string) ($item['theme'] ?? ''));
                if ($theme === '') {
                    continue;
                }
                $thematic[$theme]['theme'] = $theme;
                $thematic[$theme]['codes'][] = $item['code'] ?? '';
                $thematic[$theme]['participants'][$p->code] = true;
                if (! empty($item['quote'])) {
                    $thematic[$theme]['quotes'][] = $p->code.': '.$item['quote'];
                }
            }
        }
        $thematicSummary = collect($thematic)->map(fn ($t) => [
            'theme' => $t['theme'],
            'count' => count($t['codes']),
            'participants' => count($t['participants']),
            'codes' => array_values(array_unique(array_filter($t['codes']))),
            'quotes' => array_slice($t['quotes'] ?? [], 0, 3),
        ])->sortByDesc('count')->values();

        return response()->json([
            'participants' => $participants,
            'by_tier' => $byTier,
            'thematic' => $thematicSummary,
            'counts' => [
                'events' => UiEvent::count(),
                'feedback' => $feedback->count(),
                'decisions' => $decisions->count(),
                'questionnaires' => $q->count(),
            ],
        ]);
    }

    public function scenarios(StudyScenarios $scenarios): JsonResponse
    {
        return response()->json(['scenarios' => $scenarios->all()]);
    }

    public function storeParticipant(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['nullable', 'string', 'max:20', 'regex:/^[A-Za-z0-9_-]+$/', 'unique:study_participants,code'],
            'group' => ['nullable', 'string', 'max:40'],
            'age_group' => ['nullable', 'string', 'max:20'],
            'tech_level' => ['nullable', 'in:novice,occasional,expert'],
            'living_context' => ['nullable', 'string', 'max:40'],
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
                'age_group' => $data['age_group'] ?? null,
                'tech_level' => $data['tech_level'] ?? null,
                'living_context' => $data['living_context'] ?? null,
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

    public function storeQualitative(Request $request, StudyParticipant $participant): JsonResponse
    {
        $data = $request->validate([
            'preferred_tier' => ['nullable', 'integer', 'between:1,4'],
            'preferred_reason' => ['nullable', 'string', 'max:1000'],
            'privacy_concern' => ['nullable', 'string', 'max:1000'],
            'improvement_suggestion' => ['nullable', 'string', 'max:1000'],
            'facilitator_notes' => ['nullable', 'string', 'max:1000'],
            'thematic_codes' => ['nullable', 'array', 'max:50'],
            'thematic_codes.*.code' => ['required_with:thematic_codes', 'string', 'max:120'],
            'thematic_codes.*.theme' => ['required_with:thematic_codes', 'string', 'max:120'],
            'thematic_codes.*.quote' => ['nullable', 'string', 'max:500'],
        ]);
        $existing = is_array($participant->qualitative_feedback) ? $participant->qualitative_feedback : [];
        if (isset($data['thematic_codes']) && count($data) === 1) {
            $data = array_merge($existing, ['thematic_codes' => array_merge($existing['thematic_codes'] ?? [], $data['thematic_codes'])]);
        } else {
            $data = array_merge($existing, $data);
        }
        $participant->update(['qualitative_feedback' => $data]);

        return response()->json(['ok' => true, 'participant' => $participant->fresh()]);
    }

    public function storeDecision(Request $request): JsonResponse
    {
        $data = $request->validate([
            'participant_code' => ['nullable', 'exists:study_participants,code'],
            'participant_id' => ['nullable', 'integer', 'exists:study_participants,id'],
            'tier' => ['required', 'integer', 'between:1,4'],
            'scenario_id' => ['required', 'string', 'max:40'],
            'device_id' => ['nullable', 'string', 'max:40'],
            'selected_action' => ['required', 'string', 'max:40'],
            'expected_action' => ['required', 'string', 'max:40'],
            'confidence' => ['nullable', 'integer', 'between:1,7'],
            'latency_ms' => ['nullable', 'integer', 'min:0', 'max:3600000'],
        ]);

        $code = $this->resolveParticipantCode($data['participant_code'] ?? null, $data['participant_id'] ?? null);
        if (! $code) {
            return response()->json(['message' => 'participant_code is required'], 422);
        }

        $isCorrect = $data['selected_action'] === $data['expected_action'];
        $dec = StudyDecision::updateOrCreate(
            ['participant_code' => $code, 'tier' => $data['tier'], 'scenario_id' => $data['scenario_id']],
            [
                'device_id' => $data['device_id'] ?? null,
                'selected_action' => $data['selected_action'],
                'expected_action' => $data['expected_action'],
                'is_correct' => $isCorrect,
                'confidence' => $data['confidence'] ?? null,
                'latency_ms' => $data['latency_ms'] ?? null,
                'ts_unix' => time(),
            ],
        );

        return response()->json(['ok' => true, 'id' => $dec->id, 'is_correct' => $dec->is_correct]);
    }

    public function storeEvents(Request $request): JsonResponse
    {
        $data = $request->validate([
            'events' => ['required', 'array', 'max:200'],
            'events.*.event' => ['required', 'string', 'max:40'],
            'events.*.target' => ['nullable', 'string', 'max:80'],
            'events.*.tier' => ['nullable', 'integer', 'between:1,4'],
            'events.*.scenario_id' => ['nullable', 'string', 'max:40'],
            'events.*.device_id' => ['nullable', 'string', 'max:40'],
            'events.*.participant_code' => ['nullable', 'string', 'max:20'],
            'events.*.participant_id' => ['nullable', 'integer'],
            'events.*.client_ms' => ['nullable', 'integer'],
            'events.*.payload' => ['nullable', 'array'],
        ]);

        $ids = collect($data['events'])->pluck('participant_id')->filter()->unique()->values();
        $codeById = $ids->isNotEmpty() ? StudyParticipant::whereIn('id', $ids)->pluck('code', 'id') : collect();

        $uid = $request->user()->id;
        $now = time();
        $rows = array_map(function ($e) use ($uid, $now, $codeById) {
            $payload = $e['payload'] ?? [];
            if (! empty($e['device_id']) && ! isset($payload['device_id'])) {
                $payload['device_id'] = $e['device_id'];
            }
            $pid = $e['participant_id'] ?? null;
            $code = $e['participant_code'] ?? ($pid ? ($codeById[$pid] ?? null) : null);

            return [
                'participant_code' => $code,
                'user_id' => $uid,
                'tier' => $e['tier'] ?? null,
                'scenario_id' => $e['scenario_id'] ?? null,
                'event' => $e['event'],
                'target' => $e['target'] ?? null,
                'payload' => $payload ? json_encode($payload) : null,
                'client_ms' => $e['client_ms'] ?? null,
                'ts_unix' => $now,
            ];
        }, $data['events']);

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
            'scenario_id' => ['nullable', 'string', 'max:40'],
            'participant_code' => ['nullable', 'string', 'max:20'],
            'participant_id' => ['nullable', 'integer'],
            'comment' => ['nullable', 'string', 'max:500'],
            'snapshot' => ['nullable', 'array'],
        ]);

        $code = $this->resolveParticipantCode($data['participant_code'] ?? null, $data['participant_id'] ?? null);
        unset($data['participant_id']);
        $data['participant_code'] = $code;

        $fb = InsightFeedback::create($data + ['user_id' => $request->user()->id, 'ts_unix' => time()]);

        return response()->json(['ok' => true, 'id' => $fb->id]);
    }

    public function destroyFeedback(Request $request, InsightFeedback $feedback): JsonResponse
    {
        abort_if($feedback->user_id && $feedback->user_id !== $request->user()->id, 403);
        $feedback->delete();

        return response()->json(['ok' => true]);
    }

    public function storeQuestionnaire(Request $request): JsonResponse
    {
        $data = $request->validate([
            'participant_code' => ['required', 'exists:study_participants,code'],
            'tier' => ['required', 'integer', 'between:1,4'],
            'instrument' => ['required', 'in:sus,trust,understanding,workload,privacy,seq'],
            'answers' => ['required', 'array', 'min:1', 'max:20'],
            'answers.*' => ['required', 'integer', 'between:1,7'],
            'seconds_on_tier' => ['nullable', 'integer', 'min:0'],
        ]);

        if ($data['instrument'] === 'sus' && collect($data['answers'])->contains(fn ($v) => $v < 1 || $v > 5)) {
            return response()->json(['message' => 'SUS answers must be between 1 and 5'], 422);
        }

        $score = match ($data['instrument']) {
            'sus' => QuestionnaireResponse::susScore($data['answers']),
            'trust' => QuestionnaireResponse::likertMean($data['answers'], self::TRUST_REVERSED, 7),
            'understanding', 'workload', 'privacy', 'seq' => QuestionnaireResponse::likertMean($data['answers'], [], 7),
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
        $allowed = ['study_participants', 'ui_events', 'insight_feedback', 'questionnaire_responses', 'study_decisions'];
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

    private function resolveParticipantCode(?string $code, ?int $id): ?string
    {
        if ($code) {
            return $code;
        }

        return $id ? StudyParticipant::where('id', $id)->value('code') : null;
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
