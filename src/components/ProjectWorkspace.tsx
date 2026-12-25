import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Cloud,
  Compass,
  Folder,
  FolderSync,
  LayoutTemplate,
  Loader2,
  Lock,
  Moon,
  Package,
  Plus,
  Printer,
  ShieldAlert,
  Sparkles,
  Sun,
  Users,
  Wallet,
  Wand2,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_META,
  PROJECT_STATUSES,
  formatCurrency,
  getProjectTargetDate,
} from '../constants/categories';
import {
  autoPopulateProjectPlan,
  runCategorySidekick,
  runPreMortemCheck,
} from '../services/geminiClient';
import { exportProjectsToIcs } from '../utils/dateAndExport';
import { flattenFolderTree } from '../utils/folderTree';
import { formatSharingBadge, getEffectiveProjectSharing } from '../utils/sharing';
import type {
  BudgetItem,
  CoachSession,
  CoachSource,
  CoachStep,
  FolderSharingSettings,
  OfflinePlaybook,
  OtherPresetDetails,
  PreMortemRisk,
  PresetDetailsByCategory,
  Project,
  ProjectBudget,
  ProjectCategory,
  ProjectFolder,
  ProjectLink,
  ProjectSharingSettings,
  ProjectStatus,
  ProjectSupplies,
  ProjectTask,
  ShareRole,
  SidekickPayload,
  TaskPriority,
  TeamMember,
} from '../types/project';
import { BudgetPanel } from './BudgetPanel';
import { CategoryIcon } from './CategoryIcon';
import { CoachView } from './CoachView';
import { PresetDetailsFields } from './PresetDetailsFields';
import { ProjectFilesPanel } from './ProjectFilesPanel';
import { ProjectNotesLinksPanel } from './ProjectNotesLinksPanel';
import { ProjectSummaryModal } from './ProjectSummaryModal';
import { ShareModal } from './ShareModal';
import { SidekickDrawer } from './SidekickDrawer';
import { SuppliesPanel } from './SuppliesPanel';
import { TaskBoard } from './TaskBoard';

interface ProjectWorkspaceProps {
  project: Project;
  allProjects: Project[];
  folders: ProjectFolder[];
  teamMembers: TeamMember[];
  coachSessions: CoachSession[];
  customPlaybooks: OfflinePlaybook[];
  theme: 'light' | 'dark';
  cloudEnabled?: boolean;
  cloudUserEmail?: string | null;
  onOpenLiveUpdates?: () => void;
  onToggleTheme: () => void;
  onBackHome: () => void;
  onUpdateProject: (updated: Project) => void;
  onSaveProjectSharing: (projectId: string, sharing: ProjectSharingSettings) => void;
  onSaveFolderSharing: (folderId: string, sharing: FolderSharingSettings) => void;
  onAddTeamMember: (name: string, email: string, defaultRole: ShareRole) => TeamMember;
  onDeleteTeamMember: (memberId: string) => void;
  onConvertCategory: (projectId: string, targetCategory: ProjectCategory) => void;
  onDeleteTask: (projectId: string, task: ProjectTask) => void;
  onSaveAsTemplate: (project: Project) => void;
  onOpenCommandPalette: () => void;
  onCreateCoachSession: (session: CoachSession, autoCreateCategory?: ProjectCategory) => void;
  onUpdateCoachSession: (updated: CoachSession) => void;
  onDeleteCoachSession: (sessionId: string) => void;
  onCreateProjectFromCoach: (session: CoachSession, targetCategory?: ProjectCategory) => void;
  onAddCoachStepsToProject: (
    projectId: string,
    steps: CoachStep[],
    sources: CoachSource[],
    includeSourcesAsLinks: boolean,
  ) => void;
  onSavePlaybook: (playbook: OfflinePlaybook) => void;
  onDeleteCustomPlaybook: (playbookId: string) => void;
}

const VALID_PRIORITIES = new Set<TaskPriority>(['Low', 'Medium', 'High', 'Urgent']);

function normalizePriority(val: unknown): TaskPriority {
  if (typeof val === 'string' && VALID_PRIORITIES.has(val as TaskPriority)) {
    return val as TaskPriority;
  }
  return 'Medium';
}

export function ProjectWorkspace({
  project,
  allProjects,
  folders,
  teamMembers,
  coachSessions,
  customPlaybooks,
  theme,
  cloudEnabled = false,
  cloudUserEmail = null,
  onOpenLiveUpdates,
  onToggleTheme,
  onBackHome,
  onUpdateProject,
  onSaveProjectSharing,
  onSaveFolderSharing,
  onAddTeamMember,
  onDeleteTeamMember,
  onConvertCategory,
  onDeleteTask,
  onSaveAsTemplate,
  onOpenCommandPalette,
  onCreateCoachSession,
  onUpdateCoachSession,
  onDeleteCoachSession,
  onCreateProjectFromCoach,
  onAddCoachStepsToProject,
  onSavePlaybook,
  onDeleteCustomPlaybook,
}: ProjectWorkspaceProps) {
  const [isPresetExpanded, setIsPresetExpanded] = useState(true);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const [activeCoachSessionId, setActiveCoachSessionId] = useState<string | null>(null);
  const [aiNotes, setAiNotes] = useState('');
  const [isAutoPopulating, setIsAutoPopulating] = useState(false);
  const [isCheckingRisks, setIsCheckingRisks] = useState(false);
  const [aiBanner, setAiBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [addedMitigations, setAddedMitigations] = useState<Record<number, boolean>>({});

  // Category-Adaptive AI Sidekick Drawer state
  const [isSidekickOpen, setIsSidekickOpen] = useState(false);
  const [isSidekickLoading, setIsSidekickLoading] = useState(false);
  const [sidekickError, setSidekickError] = useState<string | null>(null);
  const [sidekickPayload, setSidekickPayload] = useState<SidekickPayload | null>(null);

  const meta = CATEGORY_META[project.category];
  const targetDateSummary = getProjectTargetDate(project);

  const patchProject = (patch: Partial<Project>) => {
    onUpdateProject({
      ...project,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleTitleChange = (newTitle: string) => {
    patchProject({ title: newTitle });
  };

  const handlePresetDetailsChange = (updatedDetails: PresetDetailsByCategory) => {
    patchProject({ presetDetails: updatedDetails });
  };

  const handleBudgetChange = (nextBudget: ProjectBudget) => {
    patchProject({ budget: nextBudget });
  };

  const handleToggleBudgetEnabled = () => {
    patchProject({
      budget: {
        ...project.budget,
        enabled: !project.budget.enabled,
      },
    });
  };

  const handleSuppliesChange = (nextSupplies: ProjectSupplies) => {
    patchProject({ supplies: nextSupplies });
  };

  const handleToggleSuppliesEnabled = () => {
    const current = project.supplies ?? { enabled: false, items: [] };
    patchProject({
      supplies: {
        ...current,
        enabled: !current.enabled,
      },
    });
  };

  const handleTasksChange = (nextTasks: ProjectTask[]) => {
    patchProject({ tasks: nextTasks });
  };

  const handleNotesChange = (notesContent: string) => {
    patchProject({ notesContent });
  };

  const handleLinksChange = (links: ProjectLink[]) => {
    patchProject({ links });
  };

  const handleExportProjectIcs = () => {
    const count = exportProjectsToIcs([project], project.title || 'seamless-project');
    setAiBanner({
      type: count > 0 ? 'success' : 'error',
      message:
        count > 0
          ? `Exported ${count} dated ${count === 1 ? 'event' : 'events'} to .ics calendar file.`
          : 'No dated target date or incomplete dated tasks found to export.',
    });
  };

  const handleCategorySwitch = (targetCategory: ProjectCategory) => {
    if (targetCategory === project.category) return;
    setSidekickPayload(null);
    setIsSidekickOpen(false);
    setAddedMitigations({});
    onConvertCategory(project.id, targetCategory);
  };

  const handleAiAutoPopulate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = aiNotes.trim();
    if (!trimmed) {
      setAiBanner({
        type: 'error',
        message: 'Paste rough notes, constraints, or a goal before running AI Auto-Populate.',
      });
      return;
    }

    setIsAutoPopulating(true);
    setAiBanner(null);

    try {
      const data = await autoPopulateProjectPlan(project, trimmed);

      const incomingDetails = (data?.presetDetails ?? {}) as Record<string, unknown>;
      const mergedDetails: Record<string, unknown> = {
        ...(project.presetDetails as unknown as Record<string, unknown>),
      };

      let filledFieldsCount = 0;
      for (const [key, val] of Object.entries(incomingDetails)) {
        const existingVal = mergedDetails[key];
        const isExistingEmpty =
          existingVal === undefined ||
          existingVal === null ||
          String(existingVal).trim() === '' ||
          (project.category === 'Other' &&
            (key === 'customField1Label' || key === 'customField2Label') &&
            (existingVal === 'Custom Field 1' || existingVal === 'Custom Field 2'));

        if (isExistingEmpty && typeof val === 'string' && val.trim() !== '') {
          mergedDetails[key] = val.trim();
          filledFieldsCount += 1;
        }
      }

      const nowIso = new Date().toISOString();
      const rawTasks = Array.isArray(data?.tasks) ? data.tasks : [];
      const generatedTasks: ProjectTask[] = rawTasks.map(
        (
          t: {
            title?: string;
            dueDate?: string;
            priority?: string;
            estimatedTime?: string;
            notes?: string;
          },
          idx: number,
        ) => ({
          id: `task-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          title: String(t.title || 'Untitled Task').trim(),
          dueDate: String(t.dueDate || '').trim(),
          priority: normalizePriority(t.priority),
          estimatedTime: String(t.estimatedTime || '').trim(),
          notes: String(t.notes || '').trim(),
          status: 'todo',
          createdAt: nowIso,
          subtasks: [],
        }),
      );

      let nextBudget = project.budget;
      let addedBudgetCount = 0;
      if (project.budget.enabled) {
        const rawBudgetItems = Array.isArray(data?.budgetItems) ? data.budgetItems : [];
        const newBudgetItems: BudgetItem[] = rawBudgetItems.map(
          (
            b: { name?: string; category?: string; estimatedCost?: number },
            idx: number,
          ) => ({
            id: `budget-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            name: String(b.name || 'Expense Item').trim(),
            category: String(b.category || 'General').trim(),
            estimatedCost: Math.max(0, Number(b.estimatedCost) || 0),
            actualCost: 0,
            paid: false,
          }),
        );
        addedBudgetCount = newBudgetItems.length;
        const suggestedCap = Number(data?.suggestedTotalBudget) || 0;
        nextBudget = {
          ...project.budget,
          totalBudget:
            project.budget.totalBudget > 0 ? project.budget.totalBudget : suggestedCap,
          items: [...project.budget.items, ...newBudgetItems],
        };
      }

      patchProject({
        presetDetails: mergedDetails as unknown as PresetDetailsByCategory,
        budget: nextBudget,
        tasks: [...generatedTasks, ...project.tasks],
      });

      setIsPresetExpanded(true);
      setAiNotes('');
      setAiBanner({
        type: 'success',
        message: `AI populated ${filledFieldsCount} preset ${filledFieldsCount === 1 ? 'field' : 'fields'}, added ${generatedTasks.length} tasks${
          addedBudgetCount > 0
            ? `, and suggested ${addedBudgetCount} budget items${
                project.budget.totalBudget === 0 && nextBudget.totalBudget > 0
                  ? ` (${formatCurrency(nextBudget.totalBudget)} target)`
                  : ''
              }`
            : ''
        }.`,
      });
    } catch (err: unknown) {
      setAiBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to auto-populate project plan.',
      });
    } finally {
      setIsAutoPopulating(false);
    }
  };

  const handleRunPreMortem = async () => {
    setIsCheckingRisks(true);
    setAiBanner(null);
    setAddedMitigations({});

    try {
      const data = await runPreMortemCheck(project);
      const risks: PreMortemRisk[] = Array.isArray(data?.risks) ? data.risks.slice(0, 3) : [];
      patchProject({ lastRisks: risks });
    } catch (err: unknown) {
      setAiBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to run pre-mortem analysis.',
      });
    } finally {
      setIsCheckingRisks(false);
    }
  };

  const handleRunSidekick = async () => {
    setIsSidekickOpen(true);
    setIsSidekickLoading(true);
    setSidekickError(null);

    try {
      const payload = await runCategorySidekick(project);
      setSidekickPayload(payload);
    } catch (err: unknown) {
      setSidekickError(
        err instanceof Error ? err.message : 'Unable to run category AI sidekick.',
      );
    } finally {
      setIsSidekickLoading(false);
    }
  };

  const handleAddMitigationAsTask = (risk: PreMortemRisk, index: number) => {
    const newTask: ProjectTask = {
      id: `task-risk-${Date.now()}-${index}`,
      title: risk.mitigation,
      dueDate: '',
      priority: risk.severity === 'High' ? 'High' : 'Medium',
      estimatedTime: '30m',
      notes: `Pre-mortem mitigation for: ${risk.title}`,
      status: 'todo',
      createdAt: new Date().toISOString(),
      subtasks: [],
    };
    patchProject({ tasks: [newTask, ...project.tasks] });
    setAddedMitigations((prev) => ({ ...prev, [index]: true }));
  };

  const handleAddTasksFromSidekick = (tasksToAdd: ProjectTask[]) => {
    const nowIso = new Date().toISOString();
    const stamped = tasksToAdd.map((t) => ({
      ...t,
      createdAt: t.createdAt ?? nowIso,
      subtasks: t.subtasks ?? [],
    }));
    patchProject({ tasks: [...stamped, ...project.tasks] });
  };

  const handleApplyOtherFields = (patch: Partial<OtherPresetDetails>) => {
    if (project.category !== 'Other') return;
    const current = project.presetDetails as OtherPresetDetails;
    patchProject({
      presetDetails: { ...current, ...patch },
    });
    setIsPresetExpanded(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Workspace Top Navigation */}
      <header className="print-hide sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${meta.bgTint} ${meta.textAccent} ${meta.borderAccent} whitespace-nowrap shrink-0`}
            >
              <CategoryIcon category={project.category} className="w-3.5 h-3.5" />
              <span>{meta.label}</span>
            </span>

            <input
              type="text"
              aria-label="Project Title"
              value={project.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              onBlur={() => {
                if (!project.title.trim()) {
                  handleTitleChange('Untitled Project');
                }
              }}
              className="min-w-[140px] flex-1 max-w-sm bg-transparent text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 px-2 py-1 rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-800 focus:border-slate-300 dark:focus:border-slate-700 focus:bg-slate-50 dark:focus:bg-slate-900 focus:outline-none transition-colors truncate"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {folders.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Project Folder"
                  title="Assign Folder"
                  value={project.folderId || ''}
                  onChange={(e) => patchProject({ folderId: e.target.value || null })}
                  className="bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="">Unfiled</option>
                  {flattenFolderTree(folders).map(({ folder, depth }) => (
                    <option key={folder.id} value={folder.id}>
                      {depth > 0 ? `${'  '.repeat(depth)}└ ` : ''}
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <select
              aria-label="Convert Category"
              title="Convert Category"
              value={project.category}
              onChange={(e) => handleCategorySwitch(e.target.value as ProjectCategory)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Convert: {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Project Status"
              value={project.status}
              onChange={(e) => patchProject({ status: e.target.value as ProjectStatus })}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-pressed={project.budget.enabled}
              onClick={handleToggleBudgetEnabled}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                project.budget.enabled
                  ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{project.budget.enabled ? 'Budget: On' : 'Budget'}</span>
            </button>

            <button
              type="button"
              aria-pressed={Boolean(project.supplies?.enabled)}
              onClick={handleToggleSuppliesEnabled}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                project.supplies?.enabled
                  ? 'border-violet-300 dark:border-violet-800/80 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>{project.supplies?.enabled ? 'Supplies: On' : 'Supplies'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportProjectIcs}
              title="Export project milestones & dated tasks to .ics calendar"
              aria-label="Export to Calendar (.ics)"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onSaveAsTemplate(project)}
              title="Save as reusable template"
              aria-label="Save as Template"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
            </button>

            {(() => {
              const eff = getEffectiveProjectSharing(project, folders);
              const ShareIcon = eff.isInherited
                ? FolderSync
                : eff.mode === 'team'
                  ? Users
                  : Lock;
              return (
                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  title="Manage sharing preferences"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    eff.needsSelection
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                      : eff.mode === 'team'
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <ShareIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{formatSharingBadge(eff)}</span>
                </button>
              );
            })()}

            {onOpenLiveUpdates && (
              <button
                type="button"
                onClick={onOpenLiveUpdates}
                title={cloudEnabled && cloudUserEmail ? `Live Updates On (${cloudUserEmail})` : 'Live Updates Off (Local-Only)'}
                aria-label="Live Updates settings"
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  cloudEnabled && cloudUserEmail
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{cloudEnabled && cloudUserEmail ? 'Live' : 'Cloud'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSummaryOpen(true)}
              title="Shareable Summary / Print PDF"
              aria-label="Shareable Summary / Print PDF"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Command Palette (Ctrl/Cmd + K)"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              ⌘K
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveCoachSessionId(null);
                setIsCoachOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Coach</span>
            </button>

            <button
              type="button"
              onClick={handleRunSidekick}
              disabled={isSidekickLoading}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${meta.borderAccent} ${meta.bgTint} ${meta.textAccent} hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{meta.sidekickLabel}</span>
              <span className="xl:hidden">Sidekick</span>
            </button>

            <button
              type="button"
              onClick={handleRunPreMortem}
              disabled={isCheckingRisks}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isCheckingRisks ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">
                {isCheckingRisks ? 'Analyzing...' : 'Risk Check'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="print-hide flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {project.cloudRole === 'viewer' && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              <strong>View-only access</strong> — shared by {project.cloudOwnerName || 'the owner'}. You can view live updates, but changes won&apos;t save back to the cloud.
            </span>
          </div>
        )}
        {/* Category Preset Details Card */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setIsPresetExpanded((prev) => !prev)}
            aria-expanded={isPresetExpanded}
            className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors rounded-xl cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className={`p-1.5 rounded-md ${meta.bgTint} ${meta.textAccent}`}>
                <CategoryIcon category={project.category} className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {project.category} Preset Details
                </h2>
                {!isPresetExpanded && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono tabular-nums">
                    Target: {targetDateSummary}
                  </p>
                )}
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              <span>{isPresetExpanded ? 'Collapse' : 'Expand'}</span>
              {isPresetExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {isPresetExpanded && (
            <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <PresetDetailsFields
                category={project.category}
                details={project.presetDetails}
                onChange={handlePresetDetailsChange}
                compact
              />
            </div>
          )}
        </section>

        {/* Rich Notes & Saved Links Panel */}
        <ProjectNotesLinksPanel
          notesContent={project.notesContent ?? ''}
          links={project.links ?? []}
          onChangeNotes={handleNotesChange}
          onChangeLinks={handleLinksChange}
        />

        {/* Project File Attachments (Upload / Preview / Download via IndexedDB) */}
        <ProjectFilesPanel
          projectId={project.id}
          files={project.files ?? []}
          onChangeFiles={(files) => patchProject({ files })}
        />

        {/* Optional Budget Tracker Panel */}
        {project.budget.enabled && (
          <BudgetPanel project={project} onChangeBudget={handleBudgetChange} />
        )}

        {/* Optional Collapsible Supplies List Panel */}
        {project.supplies?.enabled && (
          <SuppliesPanel
            supplies={project.supplies}
            onChangeSupplies={handleSuppliesChange}
          />
        )}

        {/* AI Auto-Populate Bar */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <form onSubmit={handleAiAutoPopulate} className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className={`w-4 h-4 ${meta.textAccent}`} aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  AI Quick-Plan Generator
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Fills empty {project.category} fields, generates 5–8 tasks
                {project.budget.enabled ? ', and suggests budget items' : ''}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <textarea
                rows={2}
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
                placeholder={`Paste rough notes, constraints, or a goal for this ${project.category.toLowerCase()}...`}
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
              <button
                type="submit"
                disabled={isAutoPopulating}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-stretch"
              >
                {isAutoPopulating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{isAutoPopulating ? 'Generating Plan...' : 'AI Auto-Populate'}</span>
              </button>
            </div>
          </form>

          {aiBanner && (
            <div
              role="status"
              className={`mt-3 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
                aiBanner.type === 'error'
                  ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                  : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span>{aiBanner.message}</span>
              <button
                type="button"
                onClick={() => setAiBanner(null)}
                aria-label="Dismiss message"
                className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Pre-Mortem Risk Check Results */}
        {project.lastRisks && project.lastRisks.length > 0 && (
          <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pre-Mortem Risk Check ({project.category})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => patchProject({ lastRisks: undefined })}
                aria-label="Dismiss risk analysis"
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Dismiss</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {project.lastRisks.map((risk, index) => {
                const severityClass =
                  risk.severity === 'High'
                    ? 'text-rose-700 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800/70'
                    : risk.severity === 'Low'
                      ? 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      : 'text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800/70';

                const isAdded = addedMitigations[index];

                return (
                  <div
                    key={`${risk.title}-${index}`}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {risk.title}
                        </h3>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium border shrink-0 whitespace-nowrap ${severityClass}`}
                        >
                          {risk.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {risk.blindSpot}
                      </p>
                      <p className="text-xs text-slate-800 dark:text-slate-200 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <span className="font-medium">Mitigation: </span>
                        {risk.mitigation}
                      </p>
                    </div>

                    <div className="mt-3 pt-2">
                      <button
                        type="button"
                        disabled={isAdded}
                        onClick={() => handleAddMitigationAsTask(risk, index)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white disabled:text-emerald-600 dark:disabled:text-emerald-400 cursor-pointer disabled:cursor-default"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isAdded ? 'Added to Tasks' : 'Add mitigation as task'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Task & Workflow Board */}
        <TaskBoard
          category={project.category}
          tasks={project.tasks}
          onChangeTasks={handleTasksChange}
          onDeleteTask={(task) => onDeleteTask(project.id, task)}
        />
      </main>

      {/* Shareable Summary / Print Modal */}
      {isSummaryOpen && (
        <ProjectSummaryModal project={project} onClose={() => setIsSummaryOpen(false)} />
      )}

      {/* Team Sharing Preferences Modal */}
      {isShareOpen && (
        <ShareModal
          target={{ kind: 'project', project }}
          folders={folders}
          projects={allProjects}
          teamMembers={teamMembers}
          cloudEnabled={cloudEnabled}
          cloudUserEmail={cloudUserEmail}
          onOpenLiveUpdates={onOpenLiveUpdates}
          onClose={() => setIsShareOpen(false)}
          onSaveProjectSharing={onSaveProjectSharing}
          onSaveFolderSharing={onSaveFolderSharing}
          onAddTeamMember={onAddTeamMember}
          onDeleteTeamMember={onDeleteTeamMember}
        />
      )}

      {/* Category-Adaptive AI Sidekick Drawer */}
      {isSidekickOpen && (
        <SidekickDrawer
          project={project}
          payload={sidekickPayload}
          isLoading={isSidekickLoading}
          error={sidekickError}
          onClose={() => setIsSidekickOpen(false)}
          onRegenerate={handleRunSidekick}
          onAddTasks={handleAddTasksFromSidekick}
          onApplyOtherFields={handleApplyOtherFields}
        />
      )}

      {/* Embedded Dual-Mode Coach Modal */}
      {isCoachOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Project Coach"
          onClick={() => setIsCoachOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shadow-2xl overflow-hidden my-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  Coach for {project.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsCoachOpen(false)}
                aria-label="Close Coach"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 max-h-[80vh] overflow-y-auto">
              <CoachView
                sessions={coachSessions}
                customPlaybooks={customPlaybooks}
                projects={allProjects}
                embeddedProject={project}
                activeSessionId={activeCoachSessionId}
                onSelectSessionId={setActiveCoachSessionId}
                onCreateSession={onCreateCoachSession}
                onUpdateSession={onUpdateCoachSession}
                onDeleteSession={onDeleteCoachSession}
                onCreateProjectFromSession={onCreateProjectFromCoach}
                onAddStepsToProject={onAddCoachStepsToProject}
                onSavePlaybook={onSavePlaybook}
                onDeleteCustomPlaybook={onDeleteCustomPlaybook}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
