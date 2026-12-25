import type {
  CoachEvaluationCriterion,
  CoachStep,
  CoachStepEvaluation,
} from '../types/project';
import { getEffectiveStepInputs, isStepInputFilled } from './coachInputs';

export interface RubricCriterionDef {
  id: string;
  label: string;
  maxScore: number;
  description: string;
  bands: {
    emerging: string; // 0-7
    developing: string; // 8-13
    proficient: string; // 14-17
    exemplary: string; // 18-20
  };
}

/**
 * Five weighted criteria (20 pts each = 100 pts total) modeled on publicly
 * shared academic and business-school planning rubrics. Not affiliated with
 * or endorsed by any university.
 */
export const ACADEMIC_RUBRIC_CRITERIA: RubricCriterionDef[] = [
  {
    id: 'clarity',
    label: 'Clarity & Focus',
    maxScore: 20,
    description: 'Goal, deliverable, and core decision are clear and unambiguous.',
    bands: {
      emerging: 'Core intent is missing or hard to follow.',
      developing: 'General direction is visible but key wording stays broad.',
      proficient: 'Purpose and deliverable are clearly stated and easy to scan.',
      exemplary: 'Crisp, focused, and immediately understood by any stakeholder.',
    },
  },
  {
    id: 'specificity',
    label: 'Specificity & Evidence',
    maxScore: 20,
    description: 'Uses concrete numbers, dates, owners, facts, or references instead of vague ideas.',
    bands: {
      emerging: 'Mostly placeholders or generic statements.',
      developing: 'A few details present, but measurable facts or dates are missing.',
      proficient: 'Solid concrete details supporting the core deliverable.',
      exemplary: 'Richly grounded with clear metrics, owners, dates, or evidence.',
    },
  },
  {
    id: 'feasibility',
    label: 'Scope & Feasibility',
    maxScore: 20,
    description: 'Boundaries, trade-offs, and constraints are realistic for execution.',
    bands: {
      emerging: 'Unbounded scope or unrealistic assumptions.',
      developing: 'Workable idea, though constraints or risks are lightly noted.',
      proficient: 'Realistic plan with sensible boundaries and priorities.',
      exemplary: 'Well-scoped with clear trade-offs, non-goals, and risk awareness.',
    },
  },
  {
    id: 'completeness',
    label: 'Completeness',
    maxScore: 20,
    description: 'All requested inputs, checklist items, table entries, and notes are addressed.',
    bands: {
      emerging: 'Most requested sections or checklist items are still blank.',
      developing: 'Partially filled with notable gaps remaining.',
      proficient: 'Nearly all sections and checklist actions are completed.',
      exemplary: 'Thoroughly complete across every requested deliverable.',
    },
  },
  {
    id: 'actionability',
    label: 'Actionability & Polish',
    maxScore: 20,
    description: 'Ready to execute, share, or hand off with minimal rework.',
    bands: {
      emerging: 'Requires major drafting before anyone can act on it.',
      developing: 'Usable draft, but needs tighter structure or next steps.',
      proficient: 'Organized, clear, and nearly ready for handoff or launch.',
      exemplary: 'Executive-ready, polished, and immediately actionable.',
    },
  },
];

export function getRubricBandDescriptor(def: RubricCriterionDef, score: number): {
  label: string;
  description: string;
} {
  if (score >= 18) return { label: 'Exemplary', description: def.bands.exemplary };
  if (score >= 14) return { label: 'Proficient', description: def.bands.proficient };
  if (score >= 8) return { label: 'Developing', description: def.bands.developing };
  return { label: 'Emerging', description: def.bands.emerging };
}

export function getScoreTone(score: number): {
  label: string;
  textClass: string;
  barClass: string;
  badgeClass: string;
} {
  if (score >= 90) {
    return {
      label: 'Exemplary',
      textClass: 'text-emerald-700 dark:text-emerald-300',
      barClass: 'bg-emerald-500',
      badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    };
  }
  if (score >= 75) {
    return {
      label: 'Proficient',
      textClass: 'text-indigo-700 dark:text-indigo-300',
      barClass: 'bg-indigo-500',
      badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
    };
  }
  if (score >= 55) {
    return {
      label: 'Developing',
      textClass: 'text-amber-700 dark:text-amber-300',
      barClass: 'bg-amber-500',
      badgeClass: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  return {
    label: 'Needs Work',
    textClass: 'text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-500',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  };
}

export interface OfflineReadinessMetrics {
  checklistDone: number;
  checklistTotal: number;
  checklistPct: number;
  filledInputsCount: number;
  totalInputsCount: number;
  wordCount: number;
  suggestedCompletenessScore: number; // 0-20
}

export function computeStepReadiness(step: CoachStep): OfflineReadinessMetrics {
  const inputs = getEffectiveStepInputs(step);
  const filledInputsCount = inputs.filter(isStepInputFilled).length;
  const totalInputsCount = inputs.length;

  const checklistDone = step.checkedItems.length;
  const checklistTotal = step.checklist.length;
  const checklistPct =
    checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 100;

  const textParts: string[] = [step.notes || ''];
  for (const inp of inputs) {
    if (inp.type === 'text' && inp.textValue) textParts.push(inp.textValue);
    if (inp.type === 'table' && inp.tableValue) {
      inp.tableValue.rows.forEach((r) => textParts.push(r.join(' ')));
    }
    if (inp.type === 'image' && inp.imageValue?.caption) {
      textParts.push(inp.imageValue.caption);
    }
    if (inp.type === 'checklist' && inp.checklistValue) {
      inp.checklistValue.forEach((it) => textParts.push(it.text));
    }
  }
  const combined = textParts.join(' ').trim();
  const wordCount = combined ? combined.split(/\s+/).filter(Boolean).length : 0;

  const inputRatio = totalInputsCount > 0 ? filledInputsCount / totalInputsCount : 1;
  const checklistRatio = checklistTotal > 0 ? checklistDone / checklistTotal : 1;
  const depthBonus = wordCount >= 40 ? 1 : wordCount >= 15 ? 0.65 : wordCount > 0 ? 0.35 : 0;
  const raw = (inputRatio * 0.45 + checklistRatio * 0.35 + depthBonus * 0.2) * 20;
  const suggestedCompletenessScore = Math.max(0, Math.min(20, Math.round(raw)));

  return {
    checklistDone,
    checklistTotal,
    checklistPct,
    filledInputsCount,
    totalInputsCount,
    wordCount,
    suggestedCompletenessScore,
  };
}

export function buildSelfEvaluation(
  scoresById: Record<string, number>,
  step: CoachStep,
  reflectionNote?: string,
): CoachStepEvaluation {
  const criteria: CoachEvaluationCriterion[] = ACADEMIC_RUBRIC_CRITERIA.map((def) => {
    const raw = scoresById[def.id];
    const score = Math.max(0, Math.min(def.maxScore, Math.round(Number.isFinite(raw) ? raw : 0)));
    const band = getRubricBandDescriptor(def, score);
    return {
      id: def.id,
      label: def.label,
      score,
      maxScore: def.maxScore,
      feedback: `${band.label}: ${band.description}`,
    };
  });

  const overallScore = criteria.reduce((sum, c) => sum + c.score, 0);
  const strongest = [...criteria].sort((a, b) => b.score - a.score)[0];
  const weakest = [...criteria].sort((a, b) => a.score - b.score)[0];
  const readiness = computeStepReadiness(step);

  const strengths: string[] = [];
  if (strongest && strongest.score >= 14) {
    strengths.push(`${strongest.label} (${strongest.score}/20) is your strongest area on this step.`);
  }
  if (readiness.filledInputsCount > 0 && readiness.filledInputsCount === readiness.totalInputsCount) {
    strengths.push('Every requested input section for this step has content.');
  }
  if (readiness.checklistTotal > 0 && readiness.checklistDone === readiness.checklistTotal) {
    strengths.push('All action checklist items are checked off.');
  }
  if (strengths.length === 0) {
    strengths.push('You completed a structured self-review and know where to focus next.');
  }

  const improvements: string[] = [];
  if (weakest && weakest.score < 18) {
    const def = ACADEMIC_RUBRIC_CRITERIA.find((d) => d.id === weakest.id);
    improvements.push(
      `Focus next on ${weakest.label} (${weakest.score}/20)${def ? ` — ${def.bands.exemplary}` : ''}`,
    );
  }
  if (readiness.filledInputsCount < readiness.totalInputsCount) {
    improvements.push(
      `Complete the remaining ${readiness.totalInputsCount - readiness.filledInputsCount} blank input section(s) before finalizing.`,
    );
  }
  if (readiness.checklistDone < readiness.checklistTotal) {
    improvements.push(
      `Check off the remaining ${readiness.checklistTotal - readiness.checklistDone} checklist item(s).`,
    );
  }

  const summary =
    reflectionNote?.trim() ||
    `Self-assessed at ${overallScore}/100 across ${criteria.length} rubric criteria (${readiness.filledInputsCount}/${readiness.totalInputsCount} inputs filled, ${readiness.checklistDone}/${readiness.checklistTotal} checklist items done).`;

  return {
    mode: 'self',
    overallScore,
    summary,
    criteria,
    strengths,
    improvements,
    evaluatedAt: new Date().toISOString(),
  };
}
