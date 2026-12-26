import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  FolderPlus,
  Globe,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_META } from '../constants/categories';
import {
  OFFLINE_PLAYBOOKS,
  buildGuidedOfflineSession,
  createSessionFromPlaybook,
  matchPlaybooks,
  type OfflineTimeframe,
} from '../data/coachPlaybooks';
import { runAiWebCoach } from '../services/geminiClient';
import type {
  CoachBriefInputs,
  CoachDepth,
  CoachMode,
  CoachSession,
  CoachSource,
  CoachStep,
  OfflinePlaybook,
  Project,
  ProjectCategory,
} from '../types/project';
import { EMPTY_COACH_INPUTS, hasAnyCoachInputs } from '../utils/coachSync';
import { CategoryIcon } from './CategoryIcon';
import { CoachInputsPanel } from './CoachInputsPanel';
import { CoachWalkthrough } from './CoachWalkthrough';

interface CoachViewProps {
  sessions: CoachSession[];
  customPlaybooks: OfflinePlaybook[];
  projects: Project[];
  embeddedProject?: Project | null;
  activeSessionId: string | null;
  onSelectSessionId: (id: string | null) => void;
  onCreateSession: (session: CoachSession, autoCreateCategory?: ProjectCategory) => void;
  onUpdateSession: (updated: CoachSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onCreateProjectFromSession: (session: CoachSession, targetCategory?: ProjectCategory) => void;
  onAddStepsToProject: (
    projectId: string,
    steps: CoachStep[],
    sources: CoachSource[],
    includeSourcesAsLinks: boolean,
  ) => void;
  onSavePlaybook: (playbook: OfflinePlaybook) => void;
  onDeleteCustomPlaybook: (playbookId: string) => void;
  onOpenProject?: (projectId: string) => void;
}

const SAMPLE_GOALS = [
  'Launch a monthly community workshop on a small budget',
  'Start a biweekly podcast and record 3 pilot episodes',
  'Redesign my portfolio website in two weeks',
  'Finally organize and file my overdue quarterly paperwork',
];

const DEPTH_OPTIONS: Array<{ id: CoachDepth; label: string; desc: string }> = [
  { id: 'quick', label: 'Quick', desc: '4–5 steps' },
  { id: 'balanced', label: 'Balanced', desc: '5–7 steps' },
  { id: 'deep', label: 'Deep Dive', desc: '7–9 steps' },
];

const TIMEFRAME_OPTIONS: Array<{ id: OfflineTimeframe; label: string }> = [
  { id: 'week', label: 'This week' },
  { id: 'two_weeks', label: '2 weeks' },
  { id: 'month', label: '30 days' },
  { id: 'flexible', label: 'Flexible' },
];

export function CoachView({
  sessions,
  customPlaybooks,
  projects,
  embeddedProject,
  activeSessionId,
  onSelectSessionId,
  onCreateSession,
  onUpdateSession,
  onDeleteSession,
  onCreateProjectFromSession,
  onAddStepsToProject,
  onSavePlaybook,
  onDeleteCustomPlaybook,
  onOpenProject,
}: CoachViewProps) {
  const [mode, setMode] = useState<CoachMode>('ai');
  const [offlineTab, setOfflineTab] = useState<'wizard' | 'playbooks'>('wizard');

  // Shared goal & planning brief inputs so switching between AI and Offline keeps what the user typed
  const [goalInput, setGoalInput] = useState(
    embeddedProject ? `Plan next steps for: ${embeddedProject.title}` : '',
  );
  const [category, setCategory] = useState<ProjectCategory>(
    embeddedProject?.category || 'Project',
  );
  const [depth, setDepth] = useState<CoachDepth>('balanced');
  const [timeframe, setTimeframe] = useState<OfflineTimeframe>('two_weeks');
  const [briefInputs, setBriefInputs] = useState<CoachBriefInputs>({ ...EMPTY_COACH_INPUTS });
  const [showBriefInputs, setShowBriefInputs] = useState(false);
  const [autoCreateInDashboard, setAutoCreateInDashboard] = useState(false);

  // AI Coach state
  const [isResearching, setIsResearching] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Offline Playbooks filter state
  const [playbookSearch, setPlaybookSearch] = useState('');
  const [playbookCategory, setPlaybookCategory] = useState<ProjectCategory | 'All'>('All');
  const [confirmDeletePlaybookId, setConfirmDeletePlaybookId] = useState<string | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId],
  );

  const allPlaybooks = useMemo(
    () => [...customPlaybooks, ...OFFLINE_PLAYBOOKS],
    [customPlaybooks],
  );

  const filteredPlaybooks = useMemo(() => {
    const q = playbookSearch.trim().toLowerCase();
    return allPlaybooks.filter((pb) => {
      if (playbookCategory !== 'All' && pb.category !== playbookCategory) return false;
      if (!q) return true;
      return [pb.title, pb.description, pb.category, pb.summary, ...pb.keywords]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allPlaybooks, playbookSearch, playbookCategory]);

  // Quick matching suggestion while typing in Offline Wizard
  const suggestedPlaybooks = useMemo(() => {
    if (!goalInput.trim()) return [];
    return matchPlaybooks(goalInput, 'All').slice(0, 2);
  }, [goalInput]);

  const handleStartAiCoach = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = goalInput.trim();
    if (!trimmed) {
      setAiError('Tell the coach what you want to accomplish first.');
      return;
    }

    setIsResearching(true);
    setAiError(null);
    try {
      const session = await runAiWebCoach({
        goal: trimmed,
        category,
        depth,
        project: embeddedProject ?? null,
        inputs: hasAnyCoachInputs(briefInputs) ? briefInputs : undefined,
      });
      const enriched: CoachSession = {
        ...session,
        inputs: hasAnyCoachInputs(briefInputs) ? { ...briefInputs } : undefined,
      };
      onCreateSession(
        enriched,
        !embeddedProject && autoCreateInDashboard ? category : undefined,
      );
      onSelectSessionId(enriched.id);
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Could not complete web research right now.',
      );
    } finally {
      setIsResearching(false);
    }
  };

  const handleStartOfflineWizard = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = goalInput.trim();
    if (!trimmed) return;
    const baseSession = buildGuidedOfflineSession({
      goal: trimmed,
      category,
      timeframe,
      depth,
      linkedProjectId: embeddedProject?.id,
    });
    const session: CoachSession = {
      ...baseSession,
      inputs: hasAnyCoachInputs(briefInputs) ? { ...briefInputs } : undefined,
    };
    onCreateSession(
      session,
      !embeddedProject && autoCreateInDashboard ? category : undefined,
    );
    onSelectSessionId(session.id);
  };

  const handleStartPlaybook = (pb: OfflinePlaybook) => {
    const baseSession = createSessionFromPlaybook(
      pb,
      goalInput.trim() || pb.title,
      embeddedProject?.id,
    );
    const session: CoachSession = {
      ...baseSession,
      inputs: hasAnyCoachInputs(briefInputs) ? { ...briefInputs } : undefined,
    };
    onCreateSession(
      session,
      !embeddedProject && autoCreateInDashboard ? pb.category : undefined,
    );
    onSelectSessionId(session.id);
  };

  const handleSaveSessionAsPlaybook = (session: CoachSession) => {
    const maxDay = Math.max(1, ...session.steps.map((s) => s.suggestedDueDays || 7));
    const pb: OfflinePlaybook = {
      id: `pb-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: session.goal.slice(0, 60),
      category: session.category,
      description: `Saved offline from your ${
        session.mode === 'ai' ? 'AI Coach web research' : 'Standard Coach'
      } session (${session.steps.length} steps).`,
      timeframeLabel:
        maxDay <= 7 ? '1 week' : maxDay <= 15 ? '2 weeks' : `~${Math.ceil(maxDay / 7)} weeks`,
      keywords: session.goal
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 2),
      summary: session.summary,
      keyTakeaways: [...session.keyTakeaways],
      watchOuts: [...session.watchOuts],
      steps: session.steps.map((s, idx) => ({
        title: s.title,
        phase: s.phase,
        summary: s.summary,
        checklist: [...s.checklist],
        proTip: s.proTip,
        pitfall: s.pitfall,
        estimatedTime: s.estimatedTime,
        priority: s.priority,
        suggestedDueDays: s.suggestedDueDays || (idx + 1) * 2,
      })),
      isCustom: true,
    };
    onSavePlaybook(pb);
  };

  const handleSwitchToAiForStep = (goal: string, stepTitle: string) => {
    onSelectSessionId(null);
    setMode('ai');
    setGoalInput(`${goal} — deep dive on "${stepTitle}"`);
    setAiError(null);
  };

  if (activeSession) {
    return (
      <CoachWalkthrough
        key={activeSession.id}
        session={activeSession}
        projects={projects}
        embeddedProject={embeddedProject}
        onBack={() => onSelectSessionId(null)}
        onUpdateSession={onUpdateSession}
        onDeleteSession={(id) => {
          onDeleteSession(id);
          onSelectSessionId(null);
        }}
        onCreateProjectFromSession={onCreateProjectFromSession}
        onAddStepsToProject={onAddStepsToProject}
        onSaveAsPlaybook={handleSaveSessionAsPlaybook}
        onSwitchToAiForStep={handleSwitchToAiForStep}
        onOpenProject={onOpenProject}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Dual Mode Switcher */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-indigo-500" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Step-by-Step Coach
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Pick <span className="font-medium text-slate-900 dark:text-slate-200">AI Web Research</span> for live best-practice summaries with sources, or <span className="font-medium text-slate-900 dark:text-slate-200">Standard Offline</span> for curated playbooks and a guided builder with no AI needed.
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Coach mode"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0 self-start md:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'ai'}
              onClick={() => {
                setMode('ai');
                setAiError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'ai'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>AI Coach · Web Research</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'offline'}
              onClick={() => setMode('offline')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'offline'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Standard Coach · Offline</span>
            </button>
          </div>
        </div>

        {/* AI COACH MODE */}
        {mode === 'ai' ? (
          <form onSubmit={handleStartAiCoach} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="coach-goal-ai"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                What do you need or want to accomplish?
              </label>
              <textarea
                id="coach-goal-ai"
                rows={2}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="e.g., Launch a local workshop for 30 beginners, plan a podcast launch, renovate a home office on a budget..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_GOALS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setGoalInput(sample)}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Tabbed Planning Brief Inputs (AI Coach) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowBriefInputs((prev) => !prev)}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {showBriefInputs
                    ? 'Hide Planning Brief tabs'
                    : hasAnyCoachInputs(briefInputs)
                      ? 'Edit Planning Brief (Objective, Outcomes, Non-Goals)'
                      : '+ Add Planning Brief (Objective, Outcomes, Non-Goals)'}
                </button>
                {!embeddedProject && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoCreateInDashboard}
                      onChange={(e) => setAutoCreateInDashboard(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                    <span>Automatically create &amp; link in Projects dashboard</span>
                  </label>
                )}
              </div>
              {showBriefInputs && (
                <CoachInputsPanel
                  value={briefInputs}
                  onChange={setBriefInputs}
                  accent="indigo"
                  compact
                />
              )}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="coach-category-ai"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                  >
                    Workflow Category
                  </label>
                  <select
                    id="coach-category-ai"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Walkthrough Depth
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {DEPTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDepth(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                          depth === opt.id
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                        title={opt.desc}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isResearching}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isResearching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {isResearching ? 'Searching Web & Building Plan...' : 'Search Web & Coach Me'}
                </span>
              </button>
            </div>

            {aiError && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs leading-relaxed text-rose-700 dark:text-rose-300 flex-1 min-w-0">{aiError}</p>
                <button
                  type="button"
                  onClick={() => setMode('offline')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Use Offline Coach Instead</span>
                </button>
              </div>
            )}
          </form>
        ) : (
          /* STANDARD OFFLINE COACH MODE */
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOfflineTab('wizard')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                    offlineTab === 'wizard'
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Guided Goal Builder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOfflineTab('playbooks')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                    offlineTab === 'playbooks'
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Playbook Library ({allPlaybooks.length})</span>
                </button>
              </div>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Works 100% offline · No API key required</span>
              </span>
            </div>

            {offlineTab === 'wizard' ? (
              <form onSubmit={handleStartOfflineWizard} className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="coach-goal-offline"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Describe your goal and we’ll build a structured step-by-step plan offline
                  </label>
                  <input
                    id="coach-goal-offline"
                    type="text"
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    placeholder="e.g., Host a neighborhood workshop, finish my tax paperwork, learn Spanish basics..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>

                {/* Optional Tabbed Planning Brief Inputs (Offline Coach) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBriefInputs((prev) => !prev)}
                      className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {showBriefInputs
                        ? 'Hide Planning Brief tabs'
                        : hasAnyCoachInputs(briefInputs)
                          ? 'Edit Planning Brief (Objective, Outcomes, Non-Goals)'
                          : '+ Add Planning Brief (Objective, Outcomes, Non-Goals)'}
                    </button>
                    {!embeddedProject && (
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoCreateInDashboard}
                          onChange={(e) => setAutoCreateInDashboard(e.target.checked)}
                          className="rounded border-slate-300 dark:border-slate-600"
                        />
                        <span>Automatically create &amp; link in Projects dashboard</span>
                      </label>
                    )}
                  </div>
                  {showBriefInputs && (
                    <CoachInputsPanel
                      value={briefInputs}
                      onChange={setBriefInputs}
                      accent="emerald"
                      compact
                    />
                  )}
                </div>

                {suggestedPlaybooks.length > 0 && (
                  <div className="rounded-lg border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-700 dark:text-slate-300">
                      Matching curated playbook{suggestedPlaybooks.length > 1 ? 's' : ''} ready:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {suggestedPlaybooks.map((pb) => (
                        <button
                          key={pb.id}
                          type="button"
                          onClick={() => handleStartPlaybook(pb)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>{pb.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="space-y-1">
                      <label
                        htmlFor="coach-category-offline"
                        className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                      >
                        Category
                      </label>
                      <select
                        id="coach-category-offline"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Target Timeframe
                      </span>
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                        {TIMEFRAME_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setTimeframe(opt.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                              timeframe === opt.id
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Pace / Depth
                      </span>
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                        {DEPTH_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDepth(opt.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                              depth === opt.id
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!goalInput.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>Build Guided Plan</span>
                  </button>
                </div>
              </form>
            ) : (
              /* Playbook Library Browser */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={playbookSearch}
                      onChange={(e) => setPlaybookSearch(e.target.value)}
                      placeholder="Search playbooks (e.g., workshop, podcast, taxes, move)..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['All', ...CATEGORIES] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPlaybookCategory(cat)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          playbookCategory === cat
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredPlaybooks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                    No matching playbooks. Switch to the Guided Goal Builder to generate a custom offline walkthrough.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {filteredPlaybooks.map((pb) => {
                      const meta = CATEGORY_META[pb.category];
                      const isConfirming = confirmDeletePlaybookId === pb.id;
                      return (
                        <div
                          key={pb.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-4 flex flex-col justify-between gap-3 hover:border-emerald-300 dark:hover:border-emerald-800/80 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${meta.borderAccent} ${meta.bgTint} ${meta.textAccent}`}
                              >
                                <CategoryIcon category={pb.category} className="w-3 h-3" />
                                <span>{pb.category}</span>
                              </span>
                              <div className="flex items-center gap-1.5">
                                {pb.isCustom && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                                    Saved
                                  </span>
                                )}
                                <span className="text-[11px] font-mono text-slate-400">
                                  {pb.timeframeLabel}
                                </span>
                              </div>
                            </div>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {pb.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {pb.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                            <span className="text-[11px] font-mono text-slate-500">
                              {pb.steps.length} steps
                            </span>
                            <div className="flex items-center gap-1.5">
                              {pb.isCustom &&
                                (isConfirming ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteCustomPlaybook(pb.id);
                                        setConfirmDeletePlaybookId(null);
                                      }}
                                      className="px-2 py-1 rounded text-[11px] bg-rose-600 text-white cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePlaybookId(null)}
                                      className="px-1.5 py-1 rounded text-[11px] text-slate-500 cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePlaybookId(pb.id)}
                                    title="Delete saved playbook"
                                    className="p-1.5 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                              <button
                                type="button"
                                onClick={() => handleStartPlaybook(pb)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
                              >
                                <span>Start</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Saved Coaching Sessions */}
      {sessions.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Your Saved Coaching Plans ({sessions.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sessions.map((session) => {
              const done = session.steps.filter((s) => s.completed).length;
              const pct =
                session.steps.length > 0 ? Math.round((done / session.steps.length) * 100) : 0;
              const meta = CATEGORY_META[session.category];

              return (
                <div
                  key={session.id}
                  onClick={() => onSelectSessionId(session.id)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          session.mode === 'ai'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70'
                        }`}
                      >
                        {session.mode === 'ai' ? (
                          <>
                            <Globe className="w-2.5 h-2.5" />
                            <span>AI Web</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>Offline</span>
                          </>
                        )}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${meta.textAccent}`}
                      >
                        <CategoryIcon category={session.category} className="w-3 h-3" />
                        <span>{session.category}</span>
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                      {session.goal}
                    </h4>

                    {session.sources.length > 0 && (
                      <p className="text-[11px] text-slate-400">
                        Backed by {session.sources.length} web{' '}
                        {session.sources.length === 1 ? 'source' : 'sources'}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400 font-mono">
                        {done}/{session.steps.length} steps
                      </span>
                      {pct === 100 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          Done
                        </span>
                      ) : (
                        <span className="font-mono text-slate-500">{pct}%</span>
                      )}
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {!embeddedProject && (() => {
                      const linked = session.linkedProjectId
                        ? projects.find((p) => p.id === session.linkedProjectId)
                        : null;
                      if (linked) {
                        return (
                          <div
                            className="pt-2 flex items-center justify-between gap-2 text-[11px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 min-w-0 truncate">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              <span className="truncate">Linked: {linked.title}</span>
                            </span>
                            {onOpenProject && (
                              <button
                                type="button"
                                onClick={() => onOpenProject(linked.id)}
                                className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
                              >
                                Open
                              </button>
                            )}
                          </div>
                        );
                      }
                      return (
                        <div
                          className="pt-2 flex items-center justify-between gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Turn into:
                          </span>
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            {CATEGORIES.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => onCreateProjectFromSession(session, cat)}
                                title={`Create & link new ${cat} from this Coach plan`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                              >
                                <FolderPlus className="w-2.5 h-2.5" />
                                <span>{cat}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
