import type {
  CoachBriefInputs,
  CoachSession,
  CoachStep,
  Project,
  ProjectPresetDetails,
  TaskStatus,
} from '../types/project';
import { formatStepInputForNotes } from './coachInputs';

const BRIEF_START = '--- Coaching Brief ---';
const BRIEF_END = '--- End Coaching Brief ---';

export const EMPTY_COACH_INPUTS: CoachBriefInputs = {
  objectiveStatement: '',
  measurableOutcomes: '',
  nonGoals: '',
  constraints: '',
};

export function hasAnyCoachInputs(inputs?: CoachBriefInputs): boolean {
  if (!inputs) return false;
  return Boolean(
    inputs.objectiveStatement?.trim() ||
      inputs.measurableOutcomes?.trim() ||
      inputs.nonGoals?.trim() ||
      inputs.constraints?.trim(),
  );
}

export function formatCoachBriefBlock(session: CoachSession): string {
  const lines: string[] = [BRIEF_START];
  const inputs = session.inputs;

  if (inputs?.objectiveStatement?.trim()) {
    lines.push(`Objective Statement:\n${inputs.objectiveStatement.trim()}`);
  }
  if (inputs?.measurableOutcomes?.trim()) {
    lines.push(`Measurable Outcomes:\n${inputs.measurableOutcomes.trim()}`);
  }
  if (inputs?.nonGoals?.trim()) {
    lines.push(`Non-Goals:\n${inputs.nonGoals.trim()}`);
  }
  if (inputs?.constraints?.trim()) {
    lines.push(`Constraints & Notes:\n${inputs.constraints.trim()}`);
  }
  if (session.summary?.trim()) {
    lines.push(`Summary:\n${session.summary.trim()}`);
  }
  if (session.keyTakeaways.length > 0) {
    lines.push(`Key Best Practices:\n${session.keyTakeaways.map((t) => `- ${t}`).join('\n')}`);
  }
  if (session.watchOuts.length > 0) {
    lines.push(`Watch-Outs:\n${session.watchOuts.map((w) => `- ${w}`).join('\n')}`);
  }
  lines.push(BRIEF_END);
  return lines.join('\n\n');
}

export function mergeCoachBriefIntoNotes(
  existingNotes: string | undefined,
  session: CoachSession,
): string {
  const block = formatCoachBriefBlock(session);
  const current = (existingNotes ?? '').trim();
  if (!current) return block;

  const startIdx = current.indexOf(BRIEF_START);
  const endIdx = current.indexOf(BRIEF_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = current.slice(0, startIdx).trim();
    const after = current.slice(endIdx + BRIEF_END.length).trim();
    return [before, block, after].filter(Boolean).join('\n\n');
  }

  return `${block}\n\n${current}`;
}

export function formatCoachStepNotes(step: CoachStep): string {
  const inputBlocks = (step.inputs ?? [])
    .map((input) => formatStepInputForNotes(input))
    .filter(Boolean);

  return [
    step.summary?.trim() || '',
    ...inputBlocks,
    step.notes?.trim() ? `Notes:\n${step.notes.trim()}` : '',
    step.proTip?.trim() ? `Tip: ${step.proTip.trim()}` : '',
    step.pitfall?.trim() ? `Watch out: ${step.pitfall.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Syncs updates from a linked Coach session (brief inputs, step completion,
 * checklist ticks, and per-step notes) directly into its dashboard project.
 */
export function syncSessionToLinkedProject(
  project: Project,
  session: CoachSession,
): Project {
  const nextNotesContent = mergeCoachBriefIntoNotes(project.notesContent, session);

  let nextPresetDetails = project.presetDetails;
  if (project.category === 'Project' && session.inputs) {
    const pd = project.presetDetails as ProjectPresetDetails;
    const obj = session.inputs.objectiveStatement?.trim();
    const outcomes = session.inputs.measurableOutcomes?.trim();
    if (obj || outcomes) {
      nextPresetDetails = {
        ...pd,
        ...(obj ? { objectiveScopeSummary: obj } : {}),
        ...(outcomes ? { primarySuccessMetric: outcomes } : {}),
      };
    }
  }

  const stepMap = new Map(session.steps.map((s) => [s.id, s]));
  const nextTasks = project.tasks.map((task) => {
    const linkedStep = task.coachStepId ? stepMap.get(task.coachStepId) : undefined;
    if (!linkedStep) return task;

    const nextStatus: TaskStatus = linkedStep.completed
      ? 'done'
      : task.status === 'done'
        ? 'todo'
        : task.status;

    const nextSubtasks = linkedStep.checklist.map((item, idx) => ({
      id: task.subtasks?.[idx]?.id || `sub-coach-${linkedStep.id}-${idx}`,
      title: item,
      done: linkedStep.checkedItems.includes(idx),
    }));

    return {
      ...task,
      status: nextStatus,
      notes: formatCoachStepNotes(linkedStep),
      subtasks: nextSubtasks,
    };
  });

  return {
    ...project,
    presetDetails: nextPresetDetails,
    notesContent: nextNotesContent,
    tasks: nextTasks,
    updatedAt: new Date().toISOString(),
  };
}
