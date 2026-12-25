import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { evaluateCoachStepWork } from '../services/geminiClient';
import type { CoachMode, CoachStep, CoachStepEvaluation } from '../types/project';
import {
  ACADEMIC_RUBRIC_CRITERIA,
  buildSelfEvaluation,
  computeStepReadiness,
  getRubricBandDescriptor,
  getScoreTone,
} from '../utils/coachRubric';

interface StepEvaluationPanelProps {
  mode: CoachMode;
  goal: string;
  step: CoachStep;
  onSaveEvaluation: (evaluation: CoachStepEvaluation) => void;
}

export function StepEvaluationPanel({
  mode,
  goal,
  step,
  onSaveEvaluation,
}: StepEvaluationPanelProps) {
  const [isOpen, setIsOpen] = useState(Boolean(step.evaluation));
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSelfForm, setShowSelfForm] = useState(mode === 'offline');
  const [reflectionNote, setReflectionNote] = useState('');

  const readiness = computeStepReadiness(step);

  const buildInitialScores = () => {
    const base: Record<string, number> = {};
    for (const def of ACADEMIC_RUBRIC_CRITERIA) {
      const existing = step.evaluation?.criteria.find((c) => c.id === def.id)?.score;
      base[def.id] =
        typeof existing === 'number'
          ? existing
          : def.id === 'completeness'
            ? readiness.suggestedCompletenessScore
            : 14;
    }
    return base;
  };

  const [draftScores, setDraftScores] = useState<Record<string, number>>(buildInitialScores);

  // Sync panel state cleanly when switching steps
  useEffect(() => {
    setError(null);
    setReflectionNote('');
    setShowSelfForm(mode === 'offline');
    setIsOpen(Boolean(step.evaluation));
    const next: Record<string, number> = {};
    const stepReadiness = computeStepReadiness(step);
    for (const def of ACADEMIC_RUBRIC_CRITERIA) {
      const existing = step.evaluation?.criteria.find((c) => c.id === def.id)?.score;
      next[def.id] =
        typeof existing === 'number'
          ? existing
          : def.id === 'completeness'
            ? stepReadiness.suggestedCompletenessScore
            : 14;
    }
    setDraftScores(next);
  }, [step.id, mode]);

  const draftTotal = ACADEMIC_RUBRIC_CRITERIA.reduce(
    (sum, def) => sum + (draftScores[def.id] ?? 0),
    0,
  );

  const handleRunAiEvaluation = async () => {
    setIsEvaluating(true);
    setError(null);
    try {
      const result = await evaluateCoachStepWork({ goal, step });
      onSaveEvaluation(result);
      setShowSelfForm(false);
      setIsOpen(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to evaluate this step right now.',
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleSaveSelfScore = () => {
    const result = buildSelfEvaluation(draftScores, step, reflectionNote);
    onSaveEvaluation(result);
    setIsOpen(true);
  };

  const evaluation = step.evaluation;
  const tone = evaluation ? getScoreTone(evaluation.overallScore) : null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 overflow-hidden">
      {/* Header Toggle Bar */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Rubric Review &amp; Score
          </span>
          {evaluation && tone && (
            <span
              className={`px-2 py-0.5 rounded-full border text-[11px] font-mono font-semibold tabular-nums ${tone.badgeClass}`}
            >
              {evaluation.overallScore}/100 · {tone.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          {!evaluation && (
            <span>{mode === 'ai' ? 'AI score out of 100' : 'Self-score out of 100'}</span>
          )}
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-2 space-y-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          {/* Disclaimer + Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md leading-snug">
              Scored 0–100 across 5 criteria modeled on publicly shared university planning rubric principles (not affiliated with or endorsed by Harvard).
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {mode === 'ai' && (
                <>
                  <button
                    type="button"
                    disabled={isEvaluating}
                    onClick={() => void handleRunAiEvaluation()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
                  >
                    {isEvaluating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isEvaluating
                        ? 'Evaluating...'
                        : evaluation?.mode === 'ai'
                          ? 'Re-evaluate (0–100)'
                          : 'Evaluate & Score (0–100)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSelfForm((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{showSelfForm ? 'Hide Self-Score' : 'Self-Score'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Offline Readiness Summary */}
          {(mode === 'offline' || showSelfForm) && (
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 text-center">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Inputs Filled
                </p>
                <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {readiness.filledInputsCount}/{readiness.totalInputsCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Checklist
                </p>
                <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {readiness.checklistPct}%
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Words Written
                </p>
                <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {readiness.wordCount}
                </p>
              </div>
            </div>
          )}

          {/* Saved Score Breakdown Card */}
          {evaluation && tone && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {evaluation.mode === 'ai' ? 'AI Rubric Evaluation' : 'Saved Self-Assessment'}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">
                      {new Date(evaluation.evaluatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {evaluation.summary}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-3xl font-mono font-bold tabular-nums leading-none ${tone.textClass}`}>
                    {evaluation.overallScore}
                    <span className="text-sm font-normal text-slate-400">/100</span>
                  </div>
                  <span className={`text-[11px] font-semibold ${tone.textClass}`}>
                    {tone.label}
                  </span>
                </div>
              </div>

              {/* 5 Criteria Bars */}
              <div className="space-y-2.5">
                {evaluation.criteria.map((c) => {
                  const pct = Math.round((c.score / c.maxScore) * 100);
                  const cTone = getScoreTone(pct);
                  return (
                    <div key={c.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {c.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {c.score}/{c.maxScore}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${cTone.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {c.feedback}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Strengths & Improvements */}
              {(evaluation.strengths.length > 0 || evaluation.improvements.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  {evaluation.strengths.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Strengths</span>
                      </p>
                      <ul className="space-y-1">
                        {evaluation.strengths.map((s, idx) => (
                          <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                            • {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {evaluation.improvements.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>To Raise Your Score</span>
                      </p>
                      <ul className="space-y-1">
                        {evaluation.improvements.map((imp, idx) => (
                          <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                            • {imp}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Self-Assessment Sliders Form (Offline Mode default, optional in AI Mode) */}
          {showSelfForm && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h5 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Self-Assessment Rubric (0–100)
                  </h5>
                  {mode === 'offline' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Offline mode can&apos;t auto-read freeform writing—score each criterion honestly below.
                    </p>
                  )}
                </div>
                <span className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  Total: {draftTotal}/100
                </span>
              </div>

              <div className="space-y-3">
                {ACADEMIC_RUBRIC_CRITERIA.map((def) => {
                  const val = draftScores[def.id] ?? 0;
                  const band = getRubricBandDescriptor(def, val);
                  return (
                    <div key={def.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {def.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {val}/20 · <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400">{band.label}</span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        step={1}
                        value={val}
                        onChange={(e) =>
                          setDraftScores((prev) => ({ ...prev, [def.id]: Number(e.target.value) }))
                        }
                        aria-label={`${def.label} score out of 20`}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {band.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              <textarea
                rows={2}
                value={reflectionNote}
                onChange={(e) => setReflectionNote(e.target.value)}
                placeholder="Optional reflection note (what went well or what you'll revise)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveSelfScore}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
                >
                  Save Self-Score ({draftTotal}/100)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
