import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FolderPlus,
  Globe,
  Lightbulb,
  ListPlus,
  Loader2,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_META } from '../constants/categories';
import { askCoachFollowUp } from '../services/geminiClient';
import type {
  CoachBriefInputs,
  CoachSession,
  CoachSource,
  CoachStep,
  CoachStepEvaluation,
  CoachStepInput,
  Project,
  ProjectCategory,
} from '../types/project';
import {
  getEffectiveStepExamples,
  getEffectiveStepInputs,
  isStepInputFilled,
} from '../utils/coachInputs';
import { getScoreTone } from '../utils/coachRubric';
import { EMPTY_COACH_INPUTS } from '../utils/coachSync';
import { addDaysIso, sanitizeExternalUrl, toLocalDateIso } from '../utils/dateAndExport';
import { CategoryIcon } from './CategoryIcon';
import { CoachInputsPanel } from './CoachInputsPanel';
import { StepDeliverablesPanel } from './StepDeliverablesPanel';
import { StepEvaluationPanel } from './StepEvaluationPanel';

interface CoachWalkthroughProps {
  session: CoachSession;
  projects: Project[];
  embeddedProject?: Project | null;
  onBack: () => void;
  onUpdateSession: (updated: CoachSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onCreateProjectFromSession: (session: CoachSession, targetCategory?: ProjectCategory) => void;
  onAddStepsToProject: (
    projectId: string,
    steps: CoachStep[],
    sources: CoachSource[],
    includeSourcesAsLinks: boolean,
  ) => void;
  onSaveAsPlaybook: (session: CoachSession) => void;
  onSwitchToAiForStep?: (goal: string, stepTitle: string) => void;
  onOpenProject?: (projectId: string) => void;
}

export function CoachWalkthrough({
  session,
  projects,
  embeddedProject,
  onBack,
  onUpdateSession,
  onDeleteSession,
  onCreateProjectFromSession,
  onAddStepsToProject,
  onSaveAsPlaybook,
  onSwitchToAiForStep,
  onOpenProject,
}: CoachWalkthroughProps) {
  const [followUpText, setFollowUpText] = useState('');
  const [isAskingFollowUp, setIsAskingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const [showAddToProject, setShowAddToProject] = useState(false);
  const [targetProjectId, setTargetProjectId] = useState<string>(
    embeddedProject?.id ||
      session.linkedProjectId ||
      projects.find((p) => p.status !== 'Completed')?.id ||
      projects[0]?.id ||
      '',
  );
  const [selectedStepIds, setSelectedStepIds] = useState<string[]>(() =>
    session.steps.map((s) => s.id),
  );
  const [includeLinks, setIncludeLinks] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [playbookSaved, setPlaybookSaved] = useState(false);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [createAsCategory, setCreateAsCategory] = useState<ProjectCategory>(session.category);

  const meta = CATEGORY_META[session.category];
  const safeIndex = Math.min(
    Math.max(0, session.currentStepIndex),
    Math.max(0, session.steps.length - 1),
  );
  const currentStep = session.steps[safeIndex];
  const completedCount = session.steps.filter((s) => s.completed).length;
  const progressPct =
    session.steps.length > 0 ? Math.round((completedCount / session.steps.length) * 100) : 0;

  const linkedProject = session.linkedProjectId
    ? projects.find((p) => p.id === session.linkedProjectId) ?? null
    : null;

  const updateSteps = (nextSteps: CoachStep[], nextIndex?: number) => {
    onUpdateSession({
      ...session,
      steps: nextSteps,
      currentStepIndex: nextIndex ?? safeIndex,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleInputsChange = (nextInputs: CoachBriefInputs) => {
    onUpdateSession({
      ...session,
      inputs: nextInputs,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleStepNotesChange = (stepId: string, notes: string) => {
    const nextSteps = session.steps.map((s) => (s.id === stepId ? { ...s, notes } : s));
    updateSteps(nextSteps);
  };

  const handleStepInputsChange = (
    stepId: string,
    nextStepInputs: CoachStepInput[],
    dismissedChecklistIndex?: number,
  ) => {
    const nextSteps = session.steps.map((s) => {
      if (s.id !== stepId) return s;
      const existingDismissed = s.dismissedChecklistIndices ?? [];
      const nextDismissed =
        typeof dismissedChecklistIndex === 'number' &&
        !existingDismissed.includes(dismissedChecklistIndex)
          ? [...existingDismissed, dismissedChecklistIndex]
          : existingDismissed;
      return {
        ...s,
        inputs: nextStepInputs,
        ...(nextDismissed.length > 0 ? { dismissedChecklistIndices: nextDismissed } : {}),
      };
    });
    updateSteps(nextSteps);
  };

  const handleStepEvaluationChange = (stepId: string, evaluation: CoachStepEvaluation) => {
    const nextSteps = session.steps.map((s) =>
      s.id === stepId ? { ...s, evaluation } : s,
    );
    updateSteps(nextSteps);
  };

  const handleSelectStep = (idx: number) => {
    setFollowUpError(null);
    onUpdateSession({
      ...session,
      currentStepIndex: idx,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleStepCompleted = (stepId: string) => {
    const nextSteps = session.steps.map((s) =>
      s.id === stepId ? { ...s, completed: !s.completed } : s,
    );
    updateSteps(nextSteps);
  };

  const handleCompleteAndAdvance = () => {
    if (!currentStep) return;
    const nextSteps = session.steps.map((s, idx) =>
      idx === safeIndex ? { ...s, completed: true } : s,
    );
    const nextIndex = Math.min(safeIndex + 1, session.steps.length - 1);
    updateSteps(nextSteps, nextIndex);
  };

  const handleToggleChecklistItem = (stepId: string, itemIdx: number) => {
    const nextSteps = session.steps.map((s) => {
      if (s.id !== stepId) return s;
      const hasItem = s.checkedItems.includes(itemIdx);
      const nextChecked = hasItem
        ? s.checkedItems.filter((i) => i !== itemIdx)
        : [...s.checkedItems, itemIdx].sort((a, b) => a - b);
      return { ...s, checkedItems: nextChecked };
    });
    updateSteps(nextSteps);
  };

  const handleAskFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentStep) return;
    const q = followUpText.trim();
    if (!q) return;

    setIsAskingFollowUp(true);
    setFollowUpError(null);
    try {
      const { answer, sources } = await askCoachFollowUp({
        goal: session.goal,
        stepTitle: currentStep.title,
        stepSummary: currentStep.summary,
        question: q,
      });

      const followUp = {
        id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        question: q,
        answer,
        sources,
        createdAt: new Date().toISOString(),
      };

      const nextSteps = session.steps.map((s) =>
        s.id === currentStep.id ? { ...s, followUps: [...(s.followUps || []), followUp] } : s,
      );

      // Merge any newly discovered sources cleanly into session sources
      const existingUrls = new Set(session.sources.map((src) => src.url));
      const mergedSources = [...session.sources];
      for (const src of sources) {
        if (!existingUrls.has(src.url)) {
          existingUrls.add(src.url);
          mergedSources.push(src);
        }
      }

      onUpdateSession({
        ...session,
        steps: nextSteps,
        sources: mergedSources,
        updatedAt: new Date().toISOString(),
      });
      setFollowUpText('');
    } catch (err: unknown) {
      setFollowUpError(
        err instanceof Error ? err.message : 'Unable to fetch follow-up answer right now.',
      );
    } finally {
      setIsAskingFollowUp(false);
    }
  };

  const handleSavePlaybookClick = () => {
    onSaveAsPlaybook(session);
    setPlaybookSaved(true);
    window.setTimeout(() => setPlaybookSaved(false), 3000);
  };

  const handleConfirmAddSteps = () => {
    if (!targetProjectId) return;
    const picked = session.steps.filter((s) => selectedStepIds.includes(s.id));
    if (picked.length === 0) return;
    onAddStepsToProject(
      targetProjectId,
      picked,
      session.sources,
      includeLinks && session.sources.length > 0,
    );
    const projectName = projects.find((p) => p.id === targetProjectId)?.title || 'project';
    setShowAddToProject(false);
    setAddedNotice(`Added ${picked.length} ${picked.length === 1 ? 'step' : 'steps'} to "${projectName}".`);
    window.setTimeout(() => setAddedNotice(null), 4000);
  };

  const toggleSelectStepForProject = (stepId: string) => {
    setSelectedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId],
    );
  };

  const suggestedDate =
    currentStep?.suggestedDueDays !== undefined
      ? addDaysIso(toLocalDateIso(new Date()), currentStep.suggestedDueDays)
      : '';

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Coach Plans</span>
              </button>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  session.mode === 'ai'
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70'
                }`}
              >
                {session.mode === 'ai' ? (
                  <>
                    <Globe className="w-3 h-3" />
                    <span>AI Web Research</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3 h-3" />
                    <span>Standard Offline</span>
                  </>
                )}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${meta.borderAccent} ${meta.bgTint} ${meta.textAccent}`}
              >
                <CategoryIcon category={session.category} className="w-3 h-3" />
                <span>{session.category}</span>
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {session.goal}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
              {session.summary}
            </p>
          </div>

          {/* Delete button */}
          <div className="shrink-0">
            {confirmDelete ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-xs">
                <span className="text-rose-700 dark:text-rose-300 font-medium">Delete plan?</span>
                <button
                  type="button"
                  onClick={() => onDeleteSession(session.id)}
                  className="px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete coaching plan"
                aria-label="Delete coaching plan"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-900/70 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar + Export Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-3 min-w-0 flex-1 max-w-md">
            <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
              {completedCount}/{session.steps.length} done ({progressPct}%)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSavePlaybookClick}
              disabled={playbookSaved}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:text-emerald-600 dark:disabled:text-emerald-400"
            >
              {playbookSaved ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{playbookSaved ? 'Saved to Playbooks' : 'Save as Offline Playbook'}</span>
            </button>

            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAddToProject((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ListPlus className="w-3.5 h-3.5" />
                <span>{embeddedProject ? 'Add Steps to This Project' : 'Add to Project'}</span>
              </button>
            )}

            {!embeddedProject && linkedProject ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[180px]">
                  Synced to <strong>{linkedProject.title}</strong>
                </span>
                {onOpenProject && (
                  <button
                    type="button"
                    onClick={() => onOpenProject(linkedProject.id)}
                    className="font-semibold underline hover:opacity-80 cursor-pointer shrink-0"
                  >
                    Open
                  </button>
                )}
              </div>
            ) : !embeddedProject ? (
              <div className="inline-flex items-stretch rounded-lg overflow-hidden border border-slate-900 dark:border-slate-100">
                <select
                  aria-label="Create Coach plan as category"
                  value={createAsCategory}
                  onChange={(e) => setCreateAsCategory(e.target.value as ProjectCategory)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      As {cat}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onCreateProjectFromSession(session, createAsCategory)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Create &amp; Link {createAsCategory}</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {addedNotice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{addedNotice}</span>
          </div>
        )}

        {/* Inline Add Steps to Existing Project Picker */}
        {showAddToProject && projects.length > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <label
                  htmlFor="coach-target-project"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Target project:
                </label>
                <select
                  id="coach-target-project"
                  value={targetProjectId}
                  onChange={(e) => setTargetProjectId(e.target.value)}
                  className="flex-1 max-w-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.category})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSelectedStepIds(
                    selectedStepIds.length === session.steps.length
                      ? []
                      : session.steps.map((s) => s.id),
                  )
                }
                className="text-xs text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
              >
                {selectedStepIds.length === session.steps.length ? 'Select none' : 'Select all'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
              {session.steps.map((s, idx) => (
                <label
                  key={s.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedStepIds.includes(s.id)}
                    onChange={() => toggleSelectStepForProject(s.id)}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    {idx + 1}. {s.title}
                  </span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {session.sources.length > 0 ? (
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeLinks}
                    onChange={(e) => setIncludeLinks(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                  <span>Also save {session.sources.length} web sources into project links</span>
                </label>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddToProject(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedStepIds.length === 0 || !targetProjectId}
                  onClick={handleConfirmAddSteps}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer disabled:opacity-50"
                >
                  Add {selectedStepIds.length} Selected {selectedStepIds.length === 1 ? 'Step' : 'Steps'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tabbed Planning Brief Inputs (works for BOTH AI and Offline sessions) */}
      <CoachInputsPanel
        value={session.inputs ?? EMPTY_COACH_INPUTS}
        onChange={handleInputsChange}
        accent={session.mode === 'ai' ? 'indigo' : 'emerald'}
        linkedProjectTitle={linkedProject?.title ?? null}
      />

      {/* Main Walkthrough Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Step Outline Sidebar */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5">
          <div className="px-2 py-1 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Step-by-Step Roadmap
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {session.steps.length} steps
            </span>
          </div>

          {session.steps.map((step, idx) => {
            const isSelected = idx === safeIndex;
            const checkedCount = step.checkedItems.length;
            const totalChecks = step.checklist.length;
            return (
              <div
                key={step.id}
                onClick={() => handleSelectStep(idx)}
                className={`group flex items-start gap-2.5 px-2.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-slate-900/20 dark:border-slate-200/30 bg-slate-100/90 dark:bg-slate-800/80'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleStepCompleted(step.id);
                  }}
                  aria-label={step.completed ? 'Mark step incomplete' : 'Mark step complete'}
                  className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 cursor-pointer"
                >
                  {step.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[10px] font-mono text-slate-400">0{idx + 1}</span>
                    {step.phase && (
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                        {step.phase}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs font-medium leading-snug ${
                      step.completed
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {step.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                    {step.estimatedTime && <span>{step.estimatedTime}</span>}
                    {totalChecks > 0 && (
                      <span>
                        {checkedCount}/{totalChecks} items
                      </span>
                    )}
                    {(() => {
                      const stepInputs = getEffectiveStepInputs(step);
                      if (stepInputs.length === 0) return null;
                      const filled = stepInputs.filter(isStepInputFilled).length;
                      return (
                        <span className={filled > 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                          {filled}/{stepInputs.length} inputs
                        </span>
                      );
                    })()}
                    {step.evaluation && (
                      <span
                        className={`font-semibold ${getScoreTone(step.evaluation.overallScore).textClass}`}
                      >
                        {step.evaluation.overallScore}/100
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </aside>

        {/* Active Step Focus Card */}
        {currentStep && (
          <section className="lg:col-span-8 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
              {/* Step Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                    STEP {safeIndex + 1} OF {session.steps.length}
                  </span>
                  {currentStep.phase && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {currentStep.phase}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
                    <Clock className="w-3 h-3" />
                    {currentStep.estimatedTime || 'Flexible'}
                  </span>
                  {suggestedDate && (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                      Target: {suggestedDate}
                    </span>
                  )}
                </div>

                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                    currentStep.priority === 'Urgent'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300'
                      : currentStep.priority === 'High'
                        ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {currentStep.priority} priority
                </span>
              </div>

              {/* Step Title & Body */}
              <div>
                <h3 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {currentStep.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {currentStep.summary}
                </p>
              </div>

              {/* Action Checklist */}
              {currentStep.checklist.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Action Checklist
                    </h4>
                    <span className="text-xs font-mono text-slate-400">
                      {currentStep.checkedItems.length}/{currentStep.checklist.length}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {currentStep.checklist.map((item, idx) => {
                      const checked = currentStep.checkedItems.includes(idx);
                      const matchingInput = getEffectiveStepInputs(currentStep).find(
                        (inp) => inp.checklistItemIndex === idx,
                      );
                      return (
                        <div
                          key={`${currentStep.id}-chk-${idx}`}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                            checked
                              ? 'border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleChecklistItem(currentStep.id, idx)}
                            className="flex-1 min-w-0 flex items-start gap-2.5 text-left cursor-pointer"
                          >
                            {checked ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                            )}
                            <span
                              className={`text-sm leading-snug ${
                                checked
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {item}
                            </span>
                          </button>
                          {matchingInput && (
                            <button
                              type="button"
                              onClick={() => {
                                const el = document.getElementById(
                                  `coach-input-${matchingInput.id}`,
                                );
                                el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }}
                              className="shrink-0 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                            >
                              Input ↓
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Pro Tip & Pitfall */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentStep.proTip && (
                  <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/25 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>Best-Practice Tip</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {currentStep.proTip}
                    </p>
                  </div>
                )}

                {currentStep.pitfall && (
                  <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Avoid This Pitfall</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {currentStep.pitfall}
                    </p>
                  </div>
                )}
              </div>

              {/* Examples for Your Goal (AI-generated or smart offline fallback) */}
              {(() => {
                const examples = getEffectiveStepExamples(currentStep, session.goal);
                if (examples.length === 0) return null;
                return (
                  <div className="rounded-lg border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Examples for Your Goal</span>
                    </div>
                    <ul className="space-y-1.5">
                      {examples.map((ex, exIdx) => (
                        <li
                          key={`${currentStep.id}-ex-${exIdx}`}
                          className="flex items-start justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
                        >
                          <span className="flex-1">• {ex}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const existing = currentStep.notes?.trim();
                              const nextNotes = existing ? `${existing}\n\n${ex}` : ex;
                              handleStepNotesChange(currentStep.id, nextNotes);
                            }}
                            className="shrink-0 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-[10px] font-medium text-sky-700 dark:text-sky-300 cursor-pointer"
                          >
                            Add to Notes
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {/* Dynamic Step Deliverable Inputs (1 per Action Checklist task) */}
              <StepDeliverablesPanel
                inputs={getEffectiveStepInputs(currentStep)}
                onChange={(nextInputs, dismissedIdx) =>
                  handleStepInputsChange(currentStep.id, nextInputs, dismissedIdx)
                }
                mode={session.mode}
                step={currentStep}
                goal={session.goal}
                linkedProject={Boolean(linkedProject)}
              />

              {/* Per-Step Working Notes (syncs to linked project task notes) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`coach-step-notes-${currentStep.id}`}
                    className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Extra Step Notes
                  </label>
                  {linkedProject && (
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Syncs to task notes
                    </span>
                  )}
                </div>
                <textarea
                  id={`coach-step-notes-${currentStep.id}`}
                  rows={2}
                  value={currentStep.notes ?? ''}
                  onChange={(e) => handleStepNotesChange(currentStep.id, e.target.value)}
                  placeholder="Optional quick notes or reminders for this step..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/15 focus:bg-white dark:focus:bg-slate-900 resize-y"
                />
              </div>

              {/* Academic-Style Rubric Review & Numeric Score (0-100) */}
              <StepEvaluationPanel
                mode={session.mode}
                goal={session.goal}
                step={currentStep}
                onSaveEvaluation={(evaluation) =>
                  handleStepEvaluationChange(currentStep.id, evaluation)
                }
              />

              {/* Navigation Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => handleSelectStep(safeIndex - 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleStepCompleted(currentStep.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                      currentStep.completed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{currentStep.completed ? 'Completed' : 'Mark Done'}</span>
                  </button>

                  {safeIndex < session.steps.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleCompleteAndAdvance}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
                    >
                      <span>Complete & Next Step</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleStepCompleted(currentStep.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{currentStep.completed ? 'Plan Complete!' : 'Finish Plan'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Step Follow-Up Q&A (AI Web Search) OR Handoff to AI */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-indigo-500" />
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {session.mode === 'ai'
                      ? 'Ask a Follow-Up Question About This Step'
                      : 'Want Live Web Research on This Step?'}
                  </h4>
                </div>
                {session.mode === 'ai' && (
                  <span className="text-[11px] text-slate-400">Uses live web search</span>
                )}
              </div>

              {session.mode === 'ai' ? (
                <>
                  {(currentStep.followUps || []).length > 0 && (
                    <div className="space-y-3">
                      {(currentStep.followUps || []).map((fu) => (
                        <div
                          key={fu.id}
                          className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2"
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Q: {fu.question}
                          </p>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                            {fu.answer}
                          </p>
                          {fu.sources.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {fu.sources.slice(0, 4).map((src) => (
                                <a
                                  key={src.url}
                                  href={sanitizeExternalUrl(src.url) || '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:underline max-w-[220px]"
                                >
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{src.title}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAskFollowUp} className="flex gap-2">
                    <input
                      type="text"
                      value={followUpText}
                      onChange={(e) => setFollowUpText(e.target.value)}
                      placeholder={`Ask how to handle "${currentStep.title.slice(0, 40)}"...`}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                      type="submit"
                      disabled={isAskingFollowUp || !followUpText.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                    >
                      {isAskingFollowUp ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{isAskingFollowUp ? 'Searching...' : 'Ask'}</span>
                    </button>
                  </form>

                  {followUpError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{followUpError}</p>
                  )}
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    You are in offline Standard Coach mode. Switch to AI Web Research anytime to scan current best practices and tools for this goal.
                  </p>
                  {onSwitchToAiForStep && (
                    <button
                      type="button"
                      onClick={() => onSwitchToAiForStep(session.goal, currentStep.title)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Research with AI Coach</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Key Takeaways, Watch Outs & Grounded Web Sources */}
      {(session.keyTakeaways.length > 0 ||
        session.watchOuts.length > 0 ||
        session.sources.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {session.keyTakeaways.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Key Best Practices
              </h4>
              <ul className="space-y-2">
                {session.keyTakeaways.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {session.watchOuts.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Common Watch-Outs
              </h4>
              <ul className="space-y-2">
                {session.watchOuts.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {session.sources.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Web Sources ({session.sources.length})</span>
                </h4>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {session.sources.map((src) => {
                  const safeUrl = sanitizeExternalUrl(src.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={safeUrl}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-indigo-300 dark:hover:border-indigo-800 text-xs text-slate-700 dark:text-slate-300 transition-colors"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                    </a>
                  );
                })}
              </div>

              {session.searchQueries.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1.5 inline-flex items-center gap-1">
                    <Search className="w-2.5 h-2.5" />
                    <span>Queries Searched</span>
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {session.searchQueries.slice(0, 5).map((q) => (
                      <span
                        key={q}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500 dark:text-slate-400"
                      >
                        {q}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
