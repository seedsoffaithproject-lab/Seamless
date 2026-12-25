import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudOff,
  Compass,
  Copy,
  Download,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  FolderSync,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Lock,
  Moon,
  MoreHorizontal,
  Package,
  Pencil,
  PenTool,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_META,
  FOLDER_COLORS,
  FOLDER_COLOR_META,
  createDefaultBudget,
  formatCurrency,
  getBudgetSummary,
  getProjectProgress,
  getProjectTargetDate,
} from '../constants/categories';
import {
  detectCrossProjectConflicts,
  recommendBestTask,
} from '../services/geminiClient';
import { extractDateIso, isDueToday, isOverdue, toLocalDateIso } from '../utils/dateAndExport';
import {
  flattenFolderTree,
  getChildFolders,
  getDirectSubfolderCount,
  getFolderBreadcrumbs,
  getFolderPathLabel,
  getFolderSubtreeIds,
  getRecursiveProjectCount,
} from '../utils/folderTree';
import {
  formatSharingBadge,
  getEffectiveFolderSharing,
  getEffectiveProjectSharing,
  normalizeFolderSharing,
  normalizeProjectSharing,
  normalizeTeamMembers,
} from '../utils/sharing';
import type {
  CoachSession,
  CoachSource,
  CoachStep,
  CrossProjectConflict,
  DashboardView,
  FolderColor,
  FolderSharingSettings,
  OfflinePlaybook,
  Project,
  ProjectCategory,
  ProjectFolder,
  ProjectSharingSettings,
  ProjectTemplate,
  ShareRole,
  TaskPriority,
  TaskRecommendation,
  TeamMember,
  TrashEntry,
  WhiteboardBoard,
} from '../types/project';
import { BrainstormView } from './BrainstormView';
import { CalendarTimelineView } from './CalendarTimelineView';
import { CategoryIcon } from './CategoryIcon';
import { CoachView } from './CoachView';
import { ExecutiveSummaryPanel } from './ExecutiveSummaryPanel';
import { FolderModal } from './FolderModal';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareModal, type ShareModalTarget } from './ShareModal';
import { TemplatesView } from './TemplatesView';
import { TodayQueueView } from './TodayQueueView';
import { TrashBinView } from './TrashBinView';

interface HomeDashboardProps {
  projects: Project[];
  folders: ProjectFolder[];
  teamMembers: TeamMember[];
  templates: ProjectTemplate[];
  trash: TrashEntry[];
  coachSessions: CoachSession[];
  customPlaybooks: OfflinePlaybook[];
  activeCoachSessionId: string | null;
  boards: WhiteboardBoard[];
  activeBoardId: string | null;
  activeView: DashboardView;
  selectedFolderId: string;
  theme: 'light' | 'dark';
  cloudEnabled?: boolean;
  cloudUserEmail?: string | null;
  cloudStatus?: 'off' | 'connecting' | 'signed_out' | 'syncing' | 'live' | 'error';
  onOpenLiveUpdates?: () => void;
  onToggleTheme: () => void;
  onChangeView: (view: DashboardView) => void;
  onSelectFolder: (folderId: string) => void;
  onSaveFolder: (
    name: string,
    color: FolderColor,
    parentId: string | null,
    sharing: FolderSharingSettings,
    existingId?: string,
  ) => void;
  onDeleteFolder: (folderId: string) => void;
  onMoveProjectToFolder: (projectId: string, folderId: string | null) => void;
  onSaveProjectSharing: (projectId: string, sharing: ProjectSharingSettings) => void;
  onSaveFolderSharing: (folderId: string, sharing: FolderSharingSettings) => void;
  onAddTeamMember: (name: string, email: string, defaultRole: ShareRole) => TeamMember;
  onDeleteTeamMember: (memberId: string) => void;
  onOpenProject: (projectId: string) => void;
  onOpenCreateModal: () => void;
  onOpenCommandPalette: (mode?: 'commands' | 'quick_task') => void;
  onDeleteProject: (projectId: string) => void;
  onDuplicateProject: (projectId: string) => void;
  onConvertCategory: (projectId: string, targetCategory: ProjectCategory) => void;
  onSaveAsTemplate: (project: Project) => void;
  onUseTemplate: (template: ProjectTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onToggleTaskDone: (projectId: string, taskId: string) => void;
  onRescheduleTask: (projectId: string, taskId: string, newDueDate: string) => void;
  onQuickAddTask?: (projectId: string, title: string, priority: TaskPriority, dueDate: string) => void;
  onRestoreTrash: (trashId: string) => void;
  onPermanentDeleteTrash: (trashId: string) => void;
  onEmptyTrash: () => void;
  onSelectCoachSessionId: (id: string | null) => void;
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
  onSelectBoardId: (id: string | null) => void;
  onCreateBoard: (title: string, projectId?: string | null) => WhiteboardBoard;
  onUpdateBoard: (updated: WhiteboardBoard) => void;
  onDuplicateBoard: (boardId: string) => void;
  onDeleteBoard: (boardId: string) => void;
  onImportBackup: (
    importedProjects: Project[],
    importedFolders?: ProjectFolder[],
    importedTemplates?: ProjectTemplate[],
    importedCoachSessions?: CoachSession[],
    importedPlaybooks?: OfflinePlaybook[],
    importedBoards?: WhiteboardBoard[],
    importedTeamMembers?: TeamMember[],
  ) => void;
  onRestoreSamples: () => void;
}

type FilterTab = 'All' | ProjectCategory;
type ScopeFilter = 'all' | 'private' | 'team';

const FILTER_TABS: FilterTab[] = ['All', ...CATEGORIES];

const QUICK_CONTEXT_PRESETS = [
  '30 mins, low energy, on my phone',
  '45 mins, steady focus, at laptop',
  '2 hours, high energy, deep work',
];

const CONFLICT_CACHE_KEY = 'nexusplan_conflict_cache_v1';
const EXEC_SUMMARY_OPEN_KEY = 'seamless_exec_summary_open_v2';
const VALID_FOLDER_COLORS = new Set<FolderColor>(FOLDER_COLORS);

export function HomeDashboard({
  projects,
  folders,
  teamMembers,
  templates,
  trash,
  coachSessions,
  customPlaybooks,
  activeCoachSessionId,
  boards,
  activeBoardId,
  activeView,
  selectedFolderId,
  theme,
  cloudEnabled = false,
  cloudUserEmail = null,
  cloudStatus = 'off',
  onOpenLiveUpdates,
  onToggleTheme,
  onChangeView,
  onSelectFolder,
  onSaveFolder,
  onDeleteFolder,
  onMoveProjectToFolder,
  onSaveProjectSharing,
  onSaveFolderSharing,
  onAddTeamMember,
  onDeleteTeamMember,
  onOpenProject,
  onOpenCreateModal,
  onOpenCommandPalette,
  onDeleteProject,
  onDuplicateProject,
  onConvertCategory,
  onSaveAsTemplate,
  onUseTemplate,
  onDeleteTemplate,
  onToggleTaskDone,
  onRescheduleTask,
  onQuickAddTask,
  onRestoreTrash,
  onPermanentDeleteTrash,
  onEmptyTrash,
  onSelectCoachSessionId,
  onCreateCoachSession,
  onUpdateCoachSession,
  onDeleteCoachSession,
  onCreateProjectFromCoach,
  onAddCoachStepsToProject,
  onSavePlaybook,
  onDeleteCustomPlaybook,
  onSelectBoardId,
  onCreateBoard,
  onUpdateBoard,
  onDuplicateBoard,
  onDeleteBoard,
  onImportBackup,
  onRestoreSamples,
}: HomeDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Folder Modal & Inline Delete Confirm state
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<ProjectFolder | null>(null);
  const [defaultParentIdForModal, setDefaultParentIdForModal] = useState<string | null>(null);
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);
  const [includeSubfolderProjects, setIncludeSubfolderProjects] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareModalTarget | null>(null);

  // Executive Summary open/collapsed state persisted in localStorage (collapsed by default)
  const [isExecSummaryOpen, setIsExecSummaryOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(EXEC_SUMMARY_OPEN_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // Ignore storage access errors
    }
    return false;
  });

  const handleToggleExecSummary = () => {
    setIsExecSummaryOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(EXEC_SUMMARY_OPEN_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const openNewFolderModal = (parentId: string | null) => {
    setEditingFolder(null);
    setDefaultParentIdForModal(parentId);
    setIsFolderModalOpen(true);
  };

  // Backup Export / Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // "What Should I Do Right Now?" AI Assistant state
  const [contextInput, setContextInput] = useState('');
  const [isRecommending, setIsRecommending] = useState(false);
  const [recommendation, setRecommendation] = useState<TaskRecommendation | null>(null);
  const [recommendError, setRecommendError] = useState<string | null>(null);

  // Cross-Project Conflict Detector state
  const [conflicts, setConflicts] = useState<CrossProjectConflict[]>([]);
  const [isScanningConflicts, setIsScanningConflicts] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [conflictsDismissed, setConflictsDismissed] = useState(false);

  const todayIso = toLocalDateIso();

  const todayBadgeCount = useMemo(() => {
    let count = 0;
    for (const p of projects) {
      if (p.status === 'Completed') continue;
      for (const t of p.tasks) {
        if (t.status === 'done') continue;
        const d = extractDateIso(t.dueDate);
        if (isOverdue(d, todayIso) || isDueToday(d, todayIso)) {
          count += 1;
        }
      }
    }
    return count;
  }, [projects, todayIso]);

  const folderMap = useMemo(() => {
    const map = new Map<string, ProjectFolder>();
    for (const f of folders) {
      map.set(f.id, f);
    }
    return map;
  }, [folders]);

  const projectSignature = useMemo(() => {
    return projects
      .filter((p) => p.status !== 'Completed')
      .map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        target: getProjectTargetDate(p),
        tasks: p.tasks
          .filter((t) => t.status !== 'done')
          .map((t) => `${t.id}:${t.dueDate}:${t.priority}`)
          .join(','),
      }))
      .map((x) => `${x.id}|${x.category}|${x.target}|${x.tasks}`)
      .join('||');
  }, [projects]);

  const runConflictScan = async (forceRefresh = false) => {
    const activeProjects = projects.filter((p) => p.status !== 'Completed');
    if (activeProjects.length < 2) {
      setConflicts([]);
      setConflictError(null);
      return;
    }

    if (!forceRefresh) {
      try {
        const cachedRaw = window.sessionStorage.getItem(CONFLICT_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as {
            signature?: string;
            conflicts?: CrossProjectConflict[];
          };
          if (cached.signature === projectSignature && Array.isArray(cached.conflicts)) {
            setConflicts(cached.conflicts);
            return;
          }
        }
      } catch {
        // Ignore session storage errors
      }
    }

    setIsScanningConflicts(true);
    setConflictError(null);
    setConflictsDismissed(false);

    try {
      const data = await detectCrossProjectConflicts(activeProjects);
      const detected: CrossProjectConflict[] =
        data?.hasConflicts && Array.isArray(data?.conflicts) ? data.conflicts : [];
      setConflicts(detected);

      try {
        window.sessionStorage.setItem(
          CONFLICT_CACHE_KEY,
          JSON.stringify({ signature: projectSignature, conflicts: detected }),
        );
      } catch {
        // Ignore storage errors
      }
    } catch (err: unknown) {
      setConflictError(
        err instanceof Error ? err.message : 'Unable to run conflict check.',
      );
    } finally {
      setIsScanningConflicts(false);
    }
  };

  useEffect(() => {
    if (activeView !== 'projects') return;
    const timer = window.setTimeout(() => {
      void runConflictScan(false);
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectSignature, activeView]);

  useEffect(() => {
    const handleOutsideClick = () => {
      setOpenMenuId(null);
      setConfirmDeleteId(null);
      setConfirmDeleteFolderId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const activeFolderIdOrNull =
    selectedFolderId !== 'ALL' && selectedFolderId !== 'UNFILED' && folderMap.has(selectedFolderId)
      ? selectedFolderId
      : null;

  const breadcrumbs = useMemo(
    () => getFolderBreadcrumbs(folders, activeFolderIdOrNull),
    [folders, activeFolderIdOrNull],
  );

  const directSubfolders = useMemo(
    () =>
      selectedFolderId === 'UNFILED'
        ? []
        : getChildFolders(folders, activeFolderIdOrNull).sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
    [folders, activeFolderIdOrNull, selectedFolderId],
  );

  const flattenedFolders = useMemo(() => flattenFolderTree(folders), [folders]);

  const subtreeIdsForActiveFolder = useMemo(
    () => (activeFolderIdOrNull ? getFolderSubtreeIds(folders, activeFolderIdOrNull) : null),
    [folders, activeFolderIdOrNull],
  );

  const folderFilteredProjects = useMemo(() => {
    if (selectedFolderId === 'ALL') return projects;
    if (selectedFolderId === 'UNFILED') {
      return projects.filter((p) => !p.folderId || !folderMap.has(p.folderId));
    }
    const shouldIncludeNested = includeSubfolderProjects || searchQuery.trim().length > 0;
    if (shouldIncludeNested && subtreeIdsForActiveFolder) {
      return projects.filter((p) => p.folderId && subtreeIdsForActiveFolder.has(p.folderId));
    }
    return projects.filter((p) => p.folderId === selectedFolderId);
  }, [
    projects,
    selectedFolderId,
    folderMap,
    includeSubfolderProjects,
    searchQuery,
    subtreeIdsForActiveFolder,
  ]);

  const nestedOnlyProjectCount = useMemo(() => {
    if (!activeFolderIdOrNull || !subtreeIdsForActiveFolder) return 0;
    return projects.filter(
      (p) =>
        p.folderId &&
        p.folderId !== activeFolderIdOrNull &&
        subtreeIdsForActiveFolder.has(p.folderId),
    ).length;
  }, [projects, activeFolderIdOrNull, subtreeIdsForActiveFolder]);

  const unfiledCount = useMemo(() => {
    return projects.filter((p) => !p.folderId || !folderMap.has(p.folderId)).length;
  }, [projects, folderMap]);

  const recursiveCountsByFolder = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of folders) {
      counts[f.id] = getRecursiveProjectCount(folders, projects, f.id);
    }
    return counts;
  }, [projects, folders]);

  const scopeCounts = useMemo(() => {
    let privateCount = 0;
    let teamCount = 0;
    for (const p of folderFilteredProjects) {
      const eff = getEffectiveProjectSharing(p, folders);
      if (eff.mode === 'team') teamCount += 1;
      else privateCount += 1;
    }
    return {
      all: folderFilteredProjects.length,
      private: privateCount,
      team: teamCount,
    };
  }, [folderFilteredProjects, folders]);

  const scopedProjects = useMemo(() => {
    if (scopeFilter === 'all') return folderFilteredProjects;
    return folderFilteredProjects.filter((p) => {
      const eff = getEffectiveProjectSharing(p, folders);
      return scopeFilter === 'team' ? eff.mode === 'team' : eff.mode === 'private';
    });
  }, [folderFilteredProjects, scopeFilter, folders]);

  const visibleSubfolders = useMemo(() => {
    if (scopeFilter === 'all') return directSubfolders;
    return directSubfolders.filter((folder) => {
      const fEff = getEffectiveFolderSharing(folder, folders);
      const folderMatches = scopeFilter === 'team' ? fEff.mode === 'team' : fEff.mode === 'private';
      if (folderMatches) return true;
      const subtree = getFolderSubtreeIds(folders, folder.id);
      return projects.some((p) => {
        if (!p.folderId || !subtree.has(p.folderId)) return false;
        const pEff = getEffectiveProjectSharing(p, folders);
        return scopeFilter === 'team' ? pEff.mode === 'team' : pEff.mode === 'private';
      });
    });
  }, [directSubfolders, scopeFilter, folders, projects]);

  const countsByTab = useMemo(() => {
    const counts: Record<FilterTab, number> = {
      All: scopedProjects.length,
      Event: 0,
      Creative: 0,
      Project: 0,
      Task: 0,
      Other: 0,
    };
    for (const p of scopedProjects) {
      counts[p.category] += 1;
    }
    return counts;
  }, [scopedProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedProjects.filter((project) => {
      if (activeTab !== 'All' && project.category !== activeTab) {
        return false;
      }
      if (!q) return true;
      const detailsStr = JSON.stringify(project.presetDetails).toLowerCase();
      const folderName = project.folderId ? folderMap.get(project.folderId)?.name ?? '' : '';
      return (
        project.title.toLowerCase().includes(q) ||
        project.category.toLowerCase().includes(q) ||
        project.status.toLowerCase().includes(q) ||
        folderName.toLowerCase().includes(q) ||
        detailsStr.includes(q)
      );
    });
  }, [scopedProjects, activeTab, searchQuery, folderMap]);

  const totalStats = useMemo(() => {
    const totalTasks = projects.reduce((sum, p) => sum + p.tasks.length, 0);
    const doneTasks = projects.reduce(
      (sum, p) => sum + p.tasks.filter((t) => t.status === 'done').length,
      0,
    );
    return { totalTasks, doneTasks };
  }, [projects]);

  const handleExportJson = () => {
    try {
      const payload = {
        app: 'seamless',
        version: 6,
        exportedAt: new Date().toISOString(),
        teamMembers,
        folders,
        templates,
        coachSessions,
        customPlaybooks,
        boards,
        projects,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `seamless-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setBackupNotice({
        type: 'success',
        message: `Exported ${projects.length} projects, ${boards.length} whiteboards, ${folders.length} folders, and ${coachSessions.length} coach plans.`,
      });
    } catch {
      setBackupNotice({
        type: 'error',
        message: 'Failed to export JSON backup.',
      });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const candidateList = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === 'object' &&
            'projects' in parsed &&
            Array.isArray((parsed as { projects: unknown }).projects)
          ? (parsed as { projects: unknown[] }).projects
          : null;

      if (!candidateList) {
        throw new Error('Invalid backup format. Expected a seamless JSON file.');
      }

      let importedFolders: ProjectFolder[] | undefined;
      let importedTemplates: ProjectTemplate[] | undefined;
      let importedCoachSessions: CoachSession[] | undefined;
      let importedPlaybooks: OfflinePlaybook[] | undefined;
      let importedBoards: WhiteboardBoard[] | undefined;
      let importedTeamMembers: TeamMember[] | undefined;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if ('teamMembers' in parsed && Array.isArray((parsed as { teamMembers: unknown }).teamMembers)) {
          importedTeamMembers = normalizeTeamMembers(
            (parsed as { teamMembers: unknown[] }).teamMembers,
          );
        }
        if ('folders' in parsed && Array.isArray((parsed as { folders: unknown }).folders)) {
          importedFolders = (parsed as { folders: unknown[] }).folders
            .filter((f): f is ProjectFolder => {
              if (!f || typeof f !== 'object') return false;
              const obj = f as Partial<ProjectFolder>;
              return typeof obj.id === 'string' && typeof obj.name === 'string';
            })
            .map((f) => ({
              id: f.id,
              name: f.name.trim() || 'Untitled Folder',
              color: VALID_FOLDER_COLORS.has(f.color) ? f.color : 'blue',
              parentId: typeof f.parentId === 'string' && f.parentId.trim() ? f.parentId : null,
              sharing: normalizeFolderSharing(f.sharing),
              createdAt: f.createdAt || new Date().toISOString(),
            }));
        }
        if ('templates' in parsed && Array.isArray((parsed as { templates: unknown }).templates)) {
          importedTemplates = (parsed as { templates: unknown[] }).templates.filter(
            (t): t is ProjectTemplate =>
              Boolean(t && typeof t === 'object' && typeof (t as Partial<ProjectTemplate>).id === 'string' && typeof (t as Partial<ProjectTemplate>).name === 'string'),
          );
        }
        if ('coachSessions' in parsed && Array.isArray((parsed as { coachSessions: unknown }).coachSessions)) {
          importedCoachSessions = (parsed as { coachSessions: unknown[] }).coachSessions.filter(
            (c): c is CoachSession =>
              Boolean(c && typeof c === 'object' && typeof (c as Partial<CoachSession>).id === 'string' && Array.isArray((c as Partial<CoachSession>).steps)),
          );
        }
        if ('customPlaybooks' in parsed && Array.isArray((parsed as { customPlaybooks: unknown }).customPlaybooks)) {
          importedPlaybooks = (parsed as { customPlaybooks: unknown[] }).customPlaybooks.filter(
            (pb): pb is OfflinePlaybook =>
              Boolean(pb && typeof pb === 'object' && typeof (pb as Partial<OfflinePlaybook>).id === 'string' && Array.isArray((pb as Partial<OfflinePlaybook>).steps)),
          );
        }
        if ('boards' in parsed && Array.isArray((parsed as { boards: unknown }).boards)) {
          importedBoards = (parsed as { boards: unknown[] }).boards.filter(
            (b): b is WhiteboardBoard =>
              Boolean(b && typeof b === 'object' && typeof (b as Partial<WhiteboardBoard>).id === 'string' && Array.isArray((b as Partial<WhiteboardBoard>).elements)),
          );
        }
      }

      const validCategories = new Set<ProjectCategory>(CATEGORIES);
      const sanitized: Project[] = candidateList
        .filter((item): item is Project => {
          if (!item || typeof item !== 'object') return false;
          const obj = item as Partial<Project>;
          return (
            typeof obj.id === 'string' &&
            typeof obj.title === 'string' &&
            typeof obj.category === 'string' &&
            validCategories.has(obj.category as ProjectCategory) &&
            Array.isArray(obj.tasks)
          );
        })
        .map((p) => ({
          ...p,
          folderId: typeof p.folderId === 'string' ? p.folderId : null,
          notesContent: typeof p.notesContent === 'string' ? p.notesContent : '',
          links: Array.isArray(p.links) ? p.links : [],
          files: Array.isArray(p.files) ? p.files : [],
          sharing: normalizeProjectSharing(p.sharing),
          supplies: p.supplies
            ? {
                enabled: Boolean(p.supplies.enabled),
                items: Array.isArray(p.supplies.items) ? p.supplies.items : [],
              }
            : { enabled: false, items: [] },
          budget: p.budget
            ? {
                enabled: Boolean(p.budget.enabled),
                totalBudget: Number(p.budget.totalBudget) || 0,
                items: Array.isArray(p.budget.items) ? p.budget.items : [],
              }
            : createDefaultBudget(false, 0),
          tasks: p.tasks.map((t) => ({
            ...t,
            estimatedTime: t.estimatedTime ?? '',
            subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
          })),
        }));

      if (sanitized.length === 0) {
        throw new Error('No valid projects found in the selected JSON file.');
      }

      onImportBackup(
        sanitized,
        importedFolders,
        importedTemplates,
        importedCoachSessions,
        importedPlaybooks,
        importedBoards,
        importedTeamMembers,
      );
      setBackupNotice({
        type: 'success',
        message: `Imported ${sanitized.length} projects${
          importedFolders ? `, ${importedFolders.length} folders` : ''
        }${importedTemplates ? `, and ${importedTemplates.length} templates` : ''} from backup.`,
      });
    } catch (err: unknown) {
      setBackupNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to parse JSON backup file.',
      });
    }
  };

  const handleRecommendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const query = contextInput.trim();
    if (!query) {
      setRecommendError('Enter your time available, energy level, or context first.');
      return;
    }

    setIsRecommending(true);
    setRecommendError(null);

    try {
      const data = await recommendBestTask(query, projects);
      setRecommendation(data);
    } catch (err: unknown) {
      setRecommendError(
        err instanceof Error ? err.message : 'Failed to recommend a task.',
      );
    } finally {
      setIsRecommending(false);
    }
  };

  const activeFolderObj =
    selectedFolderId !== 'ALL' && selectedFolderId !== 'UNFILED'
      ? folderMap.get(selectedFolderId) ?? null
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onChangeView('projects')}
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap cursor-pointer"
            >
              seamless
            </button>
          </div>

          <div className="flex-1 max-w-md flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeView !== 'projects') onChangeView('projects');
                }}
                placeholder="Search projects, folders, or details..."
                aria-label="Search projects"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/15 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => onOpenCommandPalette('commands')}
              title="Open Command Palette (Ctrl/Cmd + K)"
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer shrink-0"
            >
              ⌘K
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={handleExportJson}
              title="Export JSON Backup"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import JSON Backup"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCommandPalette('quick_task')}
              title="Quick Capture Task"
              aria-label="Quick Capture Task"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {onOpenLiveUpdates && (
              <button
                type="button"
                onClick={onOpenLiveUpdates}
                title={
                  cloudEnabled && cloudUserEmail
                    ? `Live Updates On (${cloudUserEmail})`
                    : cloudEnabled
                      ? 'Live Updates enabled — sign in to sync'
                      : 'Live Updates Off (Local-Only) — click to turn on'
                }
                aria-label="Live Updates & Cloud Sync settings"
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  cloudEnabled && cloudUserEmail
                    ? cloudStatus === 'error'
                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                      : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cloudEnabled && cloudUserEmail ? (
                  <Cloud className="w-3.5 h-3.5" />
                ) : (
                  <CloudOff className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {cloudEnabled && cloudUserEmail
                    ? cloudStatus === 'syncing'
                      ? 'Syncing'
                      : 'Live'
                    : 'Local'}
                </span>
              </button>
            )}

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => openNewFolderModal(activeFolderIdOrNull)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FolderPlus className="w-4 h-4" />
              <span className="hidden md:inline">
                {activeFolderIdOrNull ? 'New Subfolder' : 'New Folder'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Global View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Workspace views"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'projects', label: 'Projects', icon: LayoutGrid, badge: projects.length },
                { id: 'today', label: 'Today', icon: CalendarClock, badge: todayBadgeCount, urgent: todayBadgeCount > 0 },
                { id: 'calendar', label: 'Calendar', icon: Calendar },
                { id: 'brainstorm', label: 'Brainstorm', icon: PenTool, badge: boards.length || undefined },
                { id: 'coach', label: 'Coach', icon: Compass, badge: coachSessions.length || undefined },
                { id: 'templates', label: 'Templates', icon: LayoutTemplate, badge: templates.length || undefined },
                { id: 'trash', label: 'Trash', icon: Trash2, badge: trash.length || undefined },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeView(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {'badge' in tab && typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded-full ${
                        'urgent' in tab && tab.urgent
                          ? 'bg-rose-600 text-white'
                          : isActive
                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                            : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Backup Buttons on Smaller Viewports */}
          <div className="flex xl:hidden items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
          </div>
        </div>

        {/* Backup Notice */}
        {backupNotice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
              backupNotice.type === 'error'
                ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {backupNotice.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{backupNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBackupNotice(null)}
              aria-label="Dismiss backup notice"
              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active View Content */}
        {activeView === 'today' ? (
          <TodayQueueView
            projects={projects}
            onOpenProject={onOpenProject}
            onToggleTaskDone={onToggleTaskDone}
            onRescheduleTask={onRescheduleTask}
            onOpenQuickCapture={() => onOpenCommandPalette('quick_task')}
          />
        ) : activeView === 'calendar' ? (
          <CalendarTimelineView
            projects={projects}
            onOpenProject={onOpenProject}
            onToggleTaskDone={onToggleTaskDone}
            onQuickAddTask={onQuickAddTask}
          />
        ) : activeView === 'brainstorm' ? (
          <BrainstormView
            boards={boards}
            projects={projects}
            theme={theme}
            activeBoardId={activeBoardId}
            onSelectBoardId={onSelectBoardId}
            onCreateBoard={onCreateBoard}
            onUpdateBoard={onUpdateBoard}
            onDuplicateBoard={onDuplicateBoard}
            onDeleteBoard={onDeleteBoard}
          />
        ) : activeView === 'coach' ? (
          <CoachView
            sessions={coachSessions}
            customPlaybooks={customPlaybooks}
            projects={projects}
            activeSessionId={activeCoachSessionId}
            onSelectSessionId={onSelectCoachSessionId}
            onCreateSession={onCreateCoachSession}
            onUpdateSession={onUpdateCoachSession}
            onDeleteSession={onDeleteCoachSession}
            onCreateProjectFromSession={onCreateProjectFromCoach}
            onAddStepsToProject={onAddCoachStepsToProject}
            onSavePlaybook={onSavePlaybook}
            onDeleteCustomPlaybook={onDeleteCustomPlaybook}
            onOpenProject={onOpenProject}
          />
        ) : activeView === 'templates' ? (
          <TemplatesView
            customTemplates={templates}
            onUseTemplate={onUseTemplate}
            onDeleteTemplate={onDeleteTemplate}
          />
        ) : activeView === 'trash' ? (
          <TrashBinView
            items={trash}
            onRestore={onRestoreTrash}
            onPermanentDelete={onPermanentDeleteTrash}
            onEmptyTrash={onEmptyTrash}
          />
        ) : (
          /* Main Projects Dashboard View */
          <div className="space-y-6">
            {/* Collapsible Executive Summary Tab with Direct Project Links */}
            <ExecutiveSummaryPanel
              projects={projects}
              folders={folders}
              isOpen={isExecSummaryOpen}
              onToggleOpen={handleToggleExecSummary}
              onOpenProject={onOpenProject}
            />

            {/* Cross-Project Conflict Detector Banner */}
            {!conflictsDismissed && (conflicts.length > 0 || isScanningConflicts || conflictError) && (
              <section
                aria-label="Cross-Project Schedule Conflict Detector"
                className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {isScanningConflicts ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-600 dark:text-amber-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {isScanningConflicts
                        ? 'Scanning cross-project schedules for collisions...'
                        : conflictError
                          ? 'Schedule Conflict Check'
                          : `${conflicts.length} Cross-Project Schedule ${conflicts.length === 1 ? 'Alert' : 'Alerts'}`}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isScanningConflicts}
                      onClick={() => void runConflictScan(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Re-scan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConflictsDismissed(true)}
                      aria-label="Dismiss conflict banner"
                      className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {conflictError && (
                  <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">{conflictError}</p>
                )}

                {!isScanningConflicts && conflicts.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {conflicts.map((conflict, idx) => (
                      <div
                        key={`${conflict.title}-${idx}`}
                        className="rounded-lg border border-amber-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {conflict.title}
                          </p>
                          <span className="text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                            {conflict.timeframe}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {conflict.involvedProjects.join(' · ')}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                          {conflict.description}
                        </p>
                        <p className="text-xs text-slate-800 dark:text-slate-200 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                          <span className="font-medium">Tip: </span>
                          {conflict.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* "What Should I Do Right Now?" AI Assistant */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
              <form onSubmit={handleRecommendSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      What Should I Do Right Now?
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_CONTEXT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setContextInput(preset)}
                        className="px-2 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={contextInput}
                    onChange={(e) => setContextInput(e.target.value)}
                    placeholder="Enter available time, energy level, or context (e.g. 30 mins, low energy, on my phone)..."
                    aria-label="Current time, energy, and context"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/15 focus:bg-white dark:focus:bg-slate-900 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={isRecommending}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {isRecommending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>{isRecommending ? 'Scanning Tasks...' : 'Recommend Task'}</span>
                  </button>
                </div>
              </form>

              {recommendError && (
                <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{recommendError}</p>
              )}

              {recommendation && (
                <div className="mt-4 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Recommended Next Task
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{recommendation.projectTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{recommendation.estimatedTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>{recommendation.priority} priority</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {recommendation.taskTitle}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {recommendation.reason}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-200">
                      <span className="font-medium">First 60s move: </span>
                      {recommendation.quickStartTip}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenProject(recommendation.projectId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Open in Project</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecommendation(null)}
                      aria-label="Dismiss recommendation"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Drive-Style Nested Project Folders Browser */}
            <section aria-label="Project Folders" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Breadcrumb Navigation */}
                <nav
                  aria-label="Folder breadcrumbs"
                  className="flex flex-wrap items-center gap-1 text-xs font-medium min-w-0"
                >
                  <Folder className="w-4 h-4 text-slate-400 dark:text-slate-500 mr-1 shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => {
                      setIncludeSubfolderProjects(false);
                      onSelectFolder('ALL');
                    }}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      selectedFolderId === 'ALL'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    All Projects
                    <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-75">
                      {projects.length}
                    </span>
                  </button>

                  {selectedFolderId === 'UNFILED' && (
                    <>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="px-2 py-1 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap">
                        Unfiled
                        <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-75">
                          {unfiledCount}
                        </span>
                      </span>
                    </>
                  )}

                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    const cMeta = FOLDER_COLOR_META[crumb.color] ?? FOLDER_COLOR_META.blue;
                    return (
                      <div key={crumb.id} className="inline-flex items-center gap-1 min-w-0">
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <button
                          type="button"
                          onClick={() => {
                            setIncludeSubfolderProjects(false);
                            onSelectFolder(crumb.id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors cursor-pointer max-w-[180px] ${
                            isLast
                              ? cMeta.activeClass
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isLast ? 'bg-white/90 dark:bg-slate-900/80' : cMeta.swatch
                            }`}
                          />
                          <span className="truncate">{crumb.name}</span>
                        </button>
                      </div>
                    );
                  })}

                  {folders.length > 0 && selectedFolderId === 'ALL' && (
                    <button
                      type="button"
                      onClick={() => onSelectFolder('UNFILED')}
                      className="ml-1 inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer whitespace-nowrap"
                    >
                      <span>Unfiled</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        {unfiledCount}
                      </span>
                    </button>
                  )}
                </nav>

                <div className="flex items-center gap-3 shrink-0">
                  {activeFolderIdOrNull && nestedOnlyProjectCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setIncludeSubfolderProjects((prev) => !prev)}
                      className={`text-xs font-medium px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        includeSubfolderProjects
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {includeSubfolderProjects
                        ? 'Showing nested projects'
                        : `+ Show ${nestedOnlyProjectCount} in subfolders`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openNewFolderModal(activeFolderIdOrNull)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>{activeFolderIdOrNull ? 'New Subfolder' : 'Add Folder'}</span>
                  </button>
                </div>
              </div>

              {/* Direct Subfolders Grid */}
              {visibleSubfolders.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {visibleSubfolders.map((folder) => {
                    const cMeta = FOLDER_COLOR_META[folder.color] ?? FOLDER_COLOR_META.blue;
                    const totalProjectsInTree = recursiveCountsByFolder[folder.id] ?? 0;
                    const subCount = getDirectSubfolderCount(folders, folder.id);
                    const isConfirmingFolderDelete = confirmDeleteFolderId === folder.id;

                    return (
                      <div
                        key={folder.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isConfirmingFolderDelete) {
                            setIncludeSubfolderProjects(false);
                            onSelectFolder(folder.id);
                          }
                        }}
                        className="group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className={`p-1.5 rounded-lg shrink-0 ${cMeta.badgeClass}`}>
                            <FolderOpen className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {folder.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                              {totalProjectsInTree} {totalProjectsInTree === 1 ? 'item' : 'items'}
                              {subCount > 0
                                ? ` · ${subCount} ${subCount === 1 ? 'folder' : 'folders'}`
                                : ''}
                              {(() => {
                                const fEff = getEffectiveFolderSharing(folder, folders);
                                if (fEff.mode === 'team' && fEff.autoShareChildren) {
                                  return ` · Auto-share (${fEff.members.length})`;
                                }
                                if (fEff.mode === 'team') {
                                  return ` · Shared (${fEff.members.length})`;
                                }
                                return '';
                              })()}
                            </p>
                          </div>
                        </div>

                        {isConfirmingFolderDelete ? (
                          <div
                            className="inline-flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteFolder(folder.id);
                                setConfirmDeleteFolderId(null);
                              }}
                              className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFolderId(null)}
                              className="px-1 py-0.5 rounded text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div
                            className="inline-flex items-center gap-0.5 shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label={`Share folder ${folder.name}`}
                              title="Share folder & auto-share settings"
                              onClick={() => setShareTarget({ kind: 'folder', folder })}
                              className="p-1 rounded text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                            >
                              <Users className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Add subfolder inside ${folder.name}`}
                              title="New subfolder"
                              onClick={() => openNewFolderModal(folder.id)}
                              className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <FolderPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit or move folder ${folder.name}`}
                              title="Edit / Move folder"
                              onClick={() => {
                                setEditingFolder(folder);
                                setDefaultParentIdForModal(folder.parentId ?? null);
                                setIsFolderModalOpen(true);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete folder ${folder.name}`}
                              title="Delete folder (keeps contents)"
                              onClick={() => setConfirmDeleteFolderId(folder.id)}
                              className="p-1 rounded text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Subtle Hint when no folders exist yet */}
              {folders.length === 0 && (
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Organize projects like Google Drive — create folders and nested subfolders anytime.
                </p>
              )}
            </section>

            {/* Workspace Overview & Category Filter Tabs */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                  {activeFolderObj
                    ? activeFolderObj.name
                    : selectedFolderId === 'UNFILED'
                      ? 'Unfiled Projects'
                      : 'Project Workspace'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {scopedProjects.length}{' '}
                  {scopedProjects.length === 1 ? 'project' : 'projects'}
                  {scopeFilter === 'private'
                    ? ' (private)'
                    : scopeFilter === 'team'
                      ? ' (shared with team)'
                      : selectedFolderId === 'ALL'
                        ? ` · ${totalStats.doneTasks} of ${totalStats.totalTasks} tasks completed`
                        : ' in this view'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Lightweight Workspace Scope Switcher: All | Private | Team */}
                <div
                  role="tablist"
                  aria-label="Filter projects by privacy scope"
                  className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0"
                >
                  {(
                    [
                      { id: 'all', label: 'All', count: scopeCounts.all },
                      { id: 'private', label: 'Private', count: scopeCounts.private, icon: Lock },
                      { id: 'team', label: 'Team', count: scopeCounts.team, icon: Users },
                    ] as const
                  ).map((item) => {
                    const isActive = scopeFilter === item.id;
                    const Icon = 'icon' in item ? item.icon : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setScopeFilter(item.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? item.id === 'team'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {Icon && <Icon className="w-3 h-3" aria-hidden="true" />}
                        <span>{item.label}</span>
                        <span
                          className={`tabular-nums text-[11px] ${
                            isActive ? 'opacity-90' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {item.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  role="tablist"
                  aria-label="Filter projects by category"
                  className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
                >
                  {FILTER_TABS.map((tab) => {
                    const isActive = activeTab === tab;
                    const activeClass =
                      tab === 'All'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : `${CATEGORY_META[tab].activeTabClass} shadow-xs`;
                    return (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveTab(tab)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? activeClass
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <span>{tab}</span>
                        <span
                          className={`tabular-nums text-[11px] ${
                            isActive ? 'opacity-90' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {countsByTab[tab]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Project Grid or Empty State */}
            {filteredProjects.length === 0 ? (
              <div className="mt-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-12 text-center max-w-lg mx-auto">
                <FolderPlus className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto mb-3" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {projects.length === 0
                    ? 'No projects in your workspace'
                    : 'No matching projects found'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  {projects.length === 0
                    ? 'Create a new project from scratch, start from a template, or restore the sample workflows.'
                    : 'Try adjusting your search query, switching category tabs, or viewing All Projects.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {projects.length === 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={onOpenCreateModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>New Project</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeView('templates')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <LayoutTemplate className="w-4 h-4" />
                        <span>Browse Templates</span>
                      </button>
                      <button
                        type="button"
                        onClick={onRestoreSamples}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Load Samples</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveTab('All');
                        setScopeFilter('all');
                        onSelectFolder('ALL');
                      }}
                      className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProjects.map((project) => {
                  const meta = CATEGORY_META[project.category];
                  const progress = getProjectProgress(project);
                  const targetDate = getProjectTargetDate(project);
                  const isMenuOpen = openMenuId === project.id;
                  const isConfirmingDelete = confirmDeleteId === project.id;
                  const assignedFolder = project.folderId ? folderMap.get(project.folderId) : null;
                  const assignedFolderMeta = assignedFolder
                    ? FOLDER_COLOR_META[assignedFolder.color] ?? FOLDER_COLOR_META.blue
                    : null;

                  return (
                    <article
                      key={project.id}
                      onClick={() => {
                        if (!isMenuOpen && !isConfirmingDelete) {
                          onOpenProject(project.id);
                        }
                      }}
                      className="group relative flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
                    >
                      <div>
                        {/* Top row: Category Badge + Quick Action Menu */}
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${meta.bgTint} ${meta.textAccent} ${meta.borderAccent} whitespace-nowrap`}
                          >
                            <CategoryIcon category={project.category} className="w-3.5 h-3.5" />
                            <span>{meta.label}</span>
                          </span>

                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              aria-label={`Project actions for ${project.title}`}
                              aria-expanded={isMenuOpen}
                              onClick={() => {
                                setConfirmDeleteId(null);
                                setOpenMenuId(isMenuOpen ? null : project.id);
                              }}
                              className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {isMenuOpen && (
                              <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-20 py-1.5 max-h-[75vh] overflow-y-auto">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShareTarget({ kind: 'project', project });
                                    setOpenMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer text-left"
                                >
                                  <Users className="w-3.5 h-3.5" />
                                  <span>Share &amp; Access</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    onDuplicateProject(project.id);
                                    setOpenMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left"
                                >
                                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Duplicate Project</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveAsTemplate(project);
                                    setOpenMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left"
                                >
                                  <LayoutTemplate className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Save as Template</span>
                                </button>

                                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                                <div className="px-3.5 py-1.5">
                                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-1.5">
                                    <FolderInput className="w-3 h-3" />
                                    <span>Move to Folder</span>
                                  </div>
                                  <div className="space-y-0.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onMoveProjectToFolder(project.id, null);
                                        setOpenMenuId(null);
                                      }}
                                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs transition-colors cursor-pointer text-left ${
                                        !project.folderId
                                          ? 'bg-slate-100 dark:bg-slate-800 font-medium text-slate-900 dark:text-slate-100'
                                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                      }`}
                                    >
                                      <span>Unfiled (No folder)</span>
                                      {!project.folderId && <Check className="w-3 h-3" />}
                                    </button>
                                    {flattenedFolders.map(({ folder, depth }) => {
                                      const fMeta =
                                        FOLDER_COLOR_META[folder.color] ?? FOLDER_COLOR_META.blue;
                                      const isInFolder = project.folderId === folder.id;
                                      return (
                                        <button
                                          key={folder.id}
                                          type="button"
                                          onClick={() => {
                                            onMoveProjectToFolder(project.id, folder.id);
                                            setOpenMenuId(null);
                                          }}
                                          style={{ paddingLeft: `${8 + depth * 12}px` }}
                                          className={`w-full flex items-center justify-between gap-2 pr-2 py-1.5 rounded text-xs transition-colors cursor-pointer text-left ${
                                            isInFolder
                                              ? 'bg-slate-100 dark:bg-slate-800 font-medium text-slate-900 dark:text-slate-100'
                                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                          }`}
                                        >
                                          <span className="inline-flex items-center gap-1.5 min-w-0">
                                            {depth > 0 && (
                                              <span className="text-slate-400 text-[10px] shrink-0">
                                                └
                                              </span>
                                            )}
                                            <span
                                              className={`w-2 h-2 rounded-full shrink-0 ${fMeta.swatch}`}
                                            />
                                            <span className="truncate">{folder.name}</span>
                                          </span>
                                          {isInFolder && <Check className="w-3 h-3 shrink-0" />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                                <div className="px-3.5 py-1.5">
                                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-1.5">
                                    <Repeat className="w-3 h-3" />
                                    <span>Convert Category</span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1">
                                    {CATEGORIES.filter((c) => c !== project.category).map((targetCat) => {
                                      const targetMeta = CATEGORY_META[targetCat];
                                      return (
                                        <button
                                          key={targetCat}
                                          type="button"
                                          onClick={() => {
                                            onConvertCategory(project.id, targetCat);
                                            setOpenMenuId(null);
                                          }}
                                          className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border ${targetMeta.borderAccent} ${targetMeta.bgTint} ${targetMeta.textAccent} hover:opacity-85 transition-opacity cursor-pointer`}
                                        >
                                          <CategoryIcon category={targetCat} className="w-3 h-3 shrink-0" />
                                          <span className="truncate">{targetCat}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                                {isConfirmingDelete ? (
                                  <div className="px-3.5 py-2 flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteProject(project.id);
                                        setOpenMenuId(null);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="flex-1 px-2.5 py-1.5 rounded text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                                    >
                                      Move to Trash
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-1.5 rounded text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(project.id)}
                                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Move to Trash</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Title */}
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug group-hover:text-slate-700 dark:group-hover:text-white transition-colors">
                          {project.title}
                        </h2>

                        {/* Clean Unboxed Metadata */}
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span>{project.status}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums truncate">{targetDate}</span>
                          {assignedFolder && assignedFolderMeta && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                title={getFolderPathLabel(folders, assignedFolder.id)}
                                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate max-w-[180px]"
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${assignedFolderMeta.swatch}`}
                                />
                                <span className="truncate">
                                  {getFolderPathLabel(folders, assignedFolder.id)}
                                </span>
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {(() => {
                            const eff = getEffectiveProjectSharing(project, folders);
                            const ShareIcon = eff.isInherited
                              ? FolderSync
                              : eff.mode === 'team'
                                ? Users
                                : Lock;
                            const badgeStyle = eff.needsSelection
                              ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70'
                              : eff.mode === 'team'
                                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70'
                                : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80';
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShareTarget({ kind: 'project', project });
                                }}
                                title={
                                  eff.isInherited && eff.sourceFolder
                                    ? `Inherited from folder ${eff.sourceFolder.name} — click to customize`
                                    : eff.isCustomOverride
                                      ? 'Custom sharing override — click to edit'
                                      : 'Click to change sharing preferences'
                                }
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-opacity hover:opacity-85 cursor-pointer ${badgeStyle}`}
                              >
                                <ShareIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{formatSharingBadge(eff)}</span>
                              </button>
                            );
                          })()}
                          {project.budget?.enabled && (() => {
                            const bSummary = getBudgetSummary(project.budget);
                            const pillColor = bSummary.isOverBudget
                              ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70'
                              : bSummary.isNearLimit
                                ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70'
                                : 'text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80';
                            return (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums border ${pillColor}`}
                              >
                                <Wallet className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>
                                  {bSummary.totalBudget > 0
                                    ? `${formatCurrency(bSummary.totalSpent)} / ${formatCurrency(bSummary.totalBudget)} spent`
                                    : `${formatCurrency(bSummary.totalSpent)} spent`}
                                </span>
                              </span>
                            );
                          })()}
                          {project.supplies?.enabled && (() => {
                            const items = project.supplies.items || [];
                            const have = items.filter((i) => i.status === 'have').length;
                            return (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums border text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800/70">
                                <Package className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>
                                  {have}/{items.length} supplies
                                </span>
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Progress Footer */}
                      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            {progress.total === 0
                              ? 'No tasks yet'
                              : `${progress.completed} / ${progress.total} tasks`}
                          </span>
                          <span className="font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                            {progress.percent}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${meta.progressFill}`}
                            style={{ width: `${progress.percent}%` }}
                          />
                        </div>
                        <div className="mt-3 flex items-center justify-end text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-100 transition-colors">
                          <span className="inline-flex items-center gap-1">
                            Open workspace
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {isFolderModalOpen && (
        <FolderModal
          folders={folders}
          teamMembers={teamMembers}
          initialFolder={editingFolder}
          defaultParentId={defaultParentIdForModal}
          onClose={() => {
            setIsFolderModalOpen(false);
            setEditingFolder(null);
            setDefaultParentIdForModal(null);
          }}
          onSave={(name, color, parentId, sharing, existingId) => {
            onSaveFolder(name, color, parentId, sharing, existingId);
            setIsFolderModalOpen(false);
            setEditingFolder(null);
            setDefaultParentIdForModal(null);
          }}
          onAddTeamMember={onAddTeamMember}
          onDeleteTeamMember={onDeleteTeamMember}
        />
      )}

      {shareTarget && (
        <ShareModal
          target={shareTarget}
          folders={folders}
          projects={projects}
          teamMembers={teamMembers}
          cloudEnabled={cloudEnabled}
          cloudUserEmail={cloudUserEmail}
          onOpenLiveUpdates={onOpenLiveUpdates}
          onClose={() => setShareTarget(null)}
          onSaveProjectSharing={onSaveProjectSharing}
          onSaveFolderSharing={onSaveFolderSharing}
          onAddTeamMember={onAddTeamMember}
          onDeleteTeamMember={onDeleteTeamMember}
        />
      )}
    </div>
  );
}
