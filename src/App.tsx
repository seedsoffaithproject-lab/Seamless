import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CommandPalette } from './components/CommandPalette';
import { CreateProjectModal } from './components/CreateProjectModal';
import { HomeDashboard } from './components/HomeDashboard';
import { LiveUpdatesModal, type CloudSyncState } from './components/LiveUpdatesModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { UndoToast } from './components/UndoToast';
import {
  deleteCloudFolder,
  deleteCloudProject,
  saveCloudUserConfig,
  subscribeToCloudWorkspace,
  uploadLocalWorkspaceToCloud,
  upsertCloudFolder,
  upsertCloudProject,
} from './services/cloudSync';
import {
  auth,
  signInWithGoogle,
  signOutFirebase,
  testFirestoreConnection,
} from './services/firebaseClient';
import {
  FOLDER_COLORS,
  convertProjectCategory,
  createDefaultBudget,
  createDefaultPresetDetails,
  createDefaultSupplies,
  createProjectFromTemplate,
  createTemplateFromProject,
  duplicateProject,
} from './constants/categories';
import { SAMPLE_PROJECTS } from './data/sampleProjects';
import {
  formatCoachBriefBlock,
  formatCoachStepNotes,
  syncLinkedProjectToSession,
  syncSessionToLinkedProject,
} from './utils/coachSync';
import { addDaysIso, sanitizeExternalUrl, toLocalDateIso } from './utils/dateAndExport';
import {
  normalizeFolderSharing,
  normalizeProjectSharing,
  normalizeTeamMembers,
} from './utils/sharing';
import type {
  CoachSession,
  CoachSource,
  CoachStep,
  DashboardView,
  EventPresetDetails,
  FolderColor,
  FolderSharingSettings,
  OfflinePlaybook,
  Project,
  ProjectCategory,
  ProjectFolder,
  ProjectLink,
  ProjectPresetDetails,
  ProjectSharingSettings,
  ProjectTask,
  ProjectTemplate,
  ShareRole,
  TaskPriority,
  TeamMember,
  TrashEntry,
  WhiteboardBoard,
} from './types/project';

const PROJECTS_STORAGE_KEY = 'nexusplan_projects_v1';
const FOLDERS_STORAGE_KEY = 'seamless_folders_v1';
const TEMPLATES_STORAGE_KEY = 'seamless_templates_v1';
const TRASH_STORAGE_KEY = 'seamless_trash_v1';
const COACH_SESSIONS_STORAGE_KEY = 'seamless_coach_sessions_v1';
const CUSTOM_PLAYBOOKS_STORAGE_KEY = 'seamless_custom_playbooks_v1';
const BOARDS_STORAGE_KEY = 'seamless_boards_v1';
const TEAM_STORAGE_KEY = 'seamless_team_members_v1';
const CLOUD_SYNC_ENABLED_KEY = 'seamless_cloud_sync_enabled_v1';
const THEME_STORAGE_KEY = 'nexusplan_theme_v1';

const VALID_FOLDER_COLORS = new Set<FolderColor>(FOLDER_COLORS);

function normalizeProjects(items: Project[]): Project[] {
  return items.map((p) => {
    let budget = p.budget;
    let presetDetails = p.presetDetails;

    if (p.category === 'Event' && presetDetails) {
      const rawEvent = presetDetails as unknown as Record<string, unknown>;
      if ('totalBudget' in rawEvent && !('themeDressCode' in rawEvent)) {
        const legacyBudgetNum = Number(rawEvent.totalBudget) || 0;
        const { totalBudget: _legacy, ...rest } = rawEvent;
        presetDetails = {
          ...(rest as Omit<EventPresetDetails, 'themeDressCode'>),
          themeDressCode: '',
        };
        if (!budget && legacyBudgetNum > 0) {
          budget = createDefaultBudget(true, legacyBudgetNum);
        }
      }
    }

    return {
      ...p,
      folderId: typeof p.folderId === 'string' ? p.folderId : null,
      notesContent: typeof p.notesContent === 'string' ? p.notesContent : '',
      links: Array.isArray(p.links) ? p.links : [],
      files: Array.isArray(p.files) ? p.files : [],
      sharing: normalizeProjectSharing(p.sharing),
      presetDetails,
      budget: budget
        ? {
            enabled: Boolean(budget.enabled),
            totalBudget: Number(budget.totalBudget) || 0,
            items: Array.isArray(budget.items) ? budget.items : [],
          }
        : createDefaultBudget(false, 0),
      supplies: p.supplies
        ? {
            enabled: Boolean(p.supplies.enabled),
            items: Array.isArray(p.supplies.items) ? p.supplies.items : [],
          }
        : createDefaultSupplies(false),
      tasks: (p.tasks || []).map((t) => ({
        ...t,
        estimatedTime: t.estimatedTime ?? '',
        subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
      })),
    };
  });
}

function normalizeFolders(items: ProjectFolder[]): ProjectFolder[] {
  return items
    .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string')
    .map((f) => ({
      id: f.id,
      name: f.name.trim() || 'Untitled Folder',
      color: VALID_FOLDER_COLORS.has(f.color) ? f.color : 'blue',
      parentId: typeof f.parentId === 'string' && f.parentId.trim() ? f.parentId : null,
      sharing: normalizeFolderSharing(f.sharing),
      createdAt: f.createdAt || new Date().toISOString(),
    }));
}

function loadInitialProjects(): Project[] {
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return normalizeProjects(parsed as Project[]);
      }
    }
  } catch {
    // Fall back to sample projects if storage is unreadable
  }
  return SAMPLE_PROJECTS;
}

function loadJsonArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as T[];
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return [];
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

interface ToastState {
  message: string;
  onUndo?: () => void;
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(loadInitialProjects);
  const [folders, setFolders] = useState<ProjectFolder[]>(() =>
    normalizeFolders(loadJsonArray<ProjectFolder>(FOLDERS_STORAGE_KEY)),
  );
  const [templates, setTemplates] = useState<ProjectTemplate[]>(() =>
    loadJsonArray<ProjectTemplate>(TEMPLATES_STORAGE_KEY),
  );
  const [trash, setTrash] = useState<TrashEntry[]>(() =>
    loadJsonArray<TrashEntry>(TRASH_STORAGE_KEY),
  );
  const [coachSessions, setCoachSessions] = useState<CoachSession[]>(() =>
    loadJsonArray<CoachSession>(COACH_SESSIONS_STORAGE_KEY),
  );
  const [customPlaybooks, setCustomPlaybooks] = useState<OfflinePlaybook[]>(() =>
    loadJsonArray<OfflinePlaybook>(CUSTOM_PLAYBOOKS_STORAGE_KEY),
  );
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() =>
    normalizeTeamMembers(loadJsonArray<TeamMember>(TEAM_STORAGE_KEY)),
  );
  const [activeCoachSessionId, setActiveCoachSessionId] = useState<string | null>(null);
  const [boards, setBoards] = useState<WhiteboardBoard[]>(() => {
    const stored = loadJsonArray<WhiteboardBoard>(BOARDS_STORAGE_KEY);
    if (stored.length > 0) return stored;
    const now = new Date().toISOString();
    return [
      {
        id: 'board-default-1',
        title: 'Main Brainstorm',
        projectId: null,
        background: 'dots',
        elements: [
          {
            id: 'wb-welcome-note',
            type: 'sticky',
            x: 100,
            y: 100,
            width: 220,
            height: 150,
            text: 'Welcome to your Brainstorm Board!\n\nDraw, drop text boxes, shapes, arrows, and sticky notes.',
            fillColor: '#fef08a',
            color: '#0f172a',
          },
          {
            id: 'wb-welcome-box',
            type: 'rect',
            x: 410,
            y: 120,
            width: 200,
            height: 90,
            color: '#4f46e5',
            fillColor: '#ede9fe',
            strokeWidth: 2,
            label: 'Core Idea',
          },
          {
            id: 'wb-welcome-arrow',
            type: 'arrow',
            x1: 325,
            y1: 170,
            x2: 405,
            y2: 165,
            color: '#4f46e5',
            strokeWidth: 2,
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ];
  });
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);

  const [dashboardView, setDashboardView] = useState<DashboardView>('projects');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('ALL');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [paletteState, setPaletteState] = useState<{
    open: boolean;
    mode: 'commands' | 'quick_task';
  }>({ open: false, mode: 'commands' });
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Opt-in Firebase Live Updates state (OFF by default — strictly local-only until user turns on)
  const [cloudEnabled, setCloudEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(CLOUD_SYNC_ENABLED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncState['status']>('off');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<string | null>(null);
  const [cloudCounts, setCloudCounts] = useState({
    ownedProjectCount: 0,
    sharedProjectCount: 0,
    ownedFolderCount: 0,
    sharedFolderCount: 0,
  });
  const [isLiveUpdatesOpen, setIsLiveUpdatesOpen] = useState(false);
  const [isUploadingCloud, setIsUploadingCloud] = useState(false);
  const [cloudUploadMessage, setCloudUploadMessage] = useState<string | null>(null);

  // Refs for loop-free debounced cloud sync
  const projectsRef = useRef(projects);
  const foldersRef = useRef(folders);
  const teamMembersRef = useRef(teamMembers);
  const cloudUserRef = useRef<User | null>(cloudUser);
  const cloudEnabledRef = useRef(cloudEnabled);
  const pendingProjectIdsRef = useRef<Set<string>>(new Set());
  const pendingFolderIdsRef = useRef<Set<string>>(new Set());
  const teamDirtyRef = useRef(false);
  const flushTimerRef = useRef<number | null>(null);
  const lastCloudProjectIdsRef = useRef<Set<string>>(new Set());
  const lastCloudFolderIdsRef = useRef<Set<string>>(new Set());

  projectsRef.current = projects;
  foldersRef.current = folders;
  teamMembersRef.current = teamMembers;
  cloudUserRef.current = cloudUser;
  cloudEnabledRef.current = cloudEnabled;

  const scheduleCloudFlush = () => {
    if (!cloudEnabledRef.current || !cloudUserRef.current) return;
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
    }
    flushTimerRef.current = window.setTimeout(async () => {
      flushTimerRef.current = null;
      const user = cloudUserRef.current;
      if (!cloudEnabledRef.current || !user) return;

      const projectIds = Array.from(pendingProjectIdsRef.current);
      const folderIds = Array.from(pendingFolderIdsRef.current);
      const shouldSyncTeam = teamDirtyRef.current;
      pendingProjectIdsRef.current.clear();
      pendingFolderIdsRef.current.clear();
      teamDirtyRef.current = false;

      if (projectIds.length === 0 && folderIds.length === 0 && !shouldSyncTeam) return;

      setCloudStatus('syncing');
      const ownerName = user.displayName || user.email || 'Owner';
      try {
        if (shouldSyncTeam) {
          await saveCloudUserConfig(user.uid, ownerName, teamMembersRef.current);
        }
        const currFolders = foldersRef.current;
        for (const fid of folderIds) {
          const folder = currFolders.find((f) => f.id === fid);
          if (folder) {
            await upsertCloudFolder(user.uid, ownerName, folder, currFolders);
          }
        }
        const currProjects = projectsRef.current;
        for (const pid of projectIds) {
          const project = currProjects.find((p) => p.id === pid);
          if (project && project.cloudRole !== 'viewer') {
            await upsertCloudProject(user.uid, ownerName, project, currFolders);
          }
        }
        setCloudStatus('live');
        setCloudError(null);
        setCloudLastSyncedAt(new Date().toISOString());
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('quota exceeded')) {
          setCloudError(
            'Daily Firebase free-tier quota was reached. Changes stay saved locally and will sync after midnight Pacific.',
          );
        } else {
          setCloudError('Could not save latest changes to Firebase. Your local copy is still safe.');
        }
        setCloudStatus('error');
      }
    }, 1200);
  };

  const markProjectDirty = (projectId: string) => {
    if (!cloudEnabledRef.current || !cloudUserRef.current) return;
    pendingProjectIdsRef.current.add(projectId);
    scheduleCloudFlush();
  };

  const markFolderDirty = (folderId: string) => {
    if (!cloudEnabledRef.current || !cloudUserRef.current) return;
    pendingFolderIdsRef.current.add(folderId);
    scheduleCloudFlush();
  };

  const markTeamDirty = () => {
    if (!cloudEnabledRef.current || !cloudUserRef.current) return;
    teamDirtyRef.current = true;
    scheduleCloudFlush();
  };

  const showToast = (message: string, onUndo?: () => void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  };

  // Global Cmd/Ctrl + K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteState((prev) =>
          prev.open ? { open: false, mode: 'commands' } : { open: true, mode: 'commands' },
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [projects]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(folders));
    } catch {
      // Ignore quota errors
    }
  }, [folders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    } catch {
      // Ignore quota errors
    }
  }, [templates]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trash));
    } catch {
      // Ignore quota errors
    }
  }, [trash]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COACH_SESSIONS_STORAGE_KEY, JSON.stringify(coachSessions));
    } catch {
      // Ignore quota errors
    }
  }, [coachSessions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_PLAYBOOKS_STORAGE_KEY, JSON.stringify(customPlaybooks));
    } catch {
      // Ignore quota errors
    }
  }, [customPlaybooks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOARDS_STORAGE_KEY, JSON.stringify(boards));
    } catch {
      // Ignore quota errors
    }
  }, [boards]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(teamMembers));
    } catch {
      // Ignore quota errors
    }
  }, [teamMembers]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Persist opt-in Live Updates preference
  useEffect(() => {
    try {
      window.localStorage.setItem(CLOUD_SYNC_ENABLED_KEY, cloudEnabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }, [cloudEnabled]);

  // Only connect to Firebase Auth & Firestore when the user explicitly opts IN
  useEffect(() => {
    if (!cloudEnabled) {
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      pendingProjectIdsRef.current.clear();
      pendingFolderIdsRef.current.clear();
      teamDirtyRef.current = false;
      setCloudStatus('off');
      setCloudError(null);
      return;
    }

    let active = true;
    setCloudStatus('connecting');
    void testFirestoreConnection().then((res) => {
      if (active && !res.ok && res.message) {
        setCloudError(res.message);
      }
    });

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      setCloudUser(user);
      if (!user) {
        setCloudStatus('signed_out');
        setCloudCounts({
          ownedProjectCount: 0,
          sharedProjectCount: 0,
          ownedFolderCount: 0,
          sharedFolderCount: 0,
        });
      }
    });

    return () => {
      active = false;
      unsubAuth();
    };
  }, [cloudEnabled]);

  // Subscribe to owned + shared Firestore items only while opted-in and authenticated
  useEffect(() => {
    if (!cloudEnabled || !cloudUser) return;
    setCloudStatus('syncing');

    const unsub = subscribeToCloudWorkspace(
      cloudUser,
      (payload) => {
        setCloudCounts({
          ownedProjectCount: payload.ownedProjectCount,
          sharedProjectCount: payload.sharedProjectCount,
          ownedFolderCount: payload.ownedFolderCount,
          sharedFolderCount: payload.sharedFolderCount,
        });

        const incomingFolderIds = new Set(payload.folders.map((f) => f.id));
        const incomingProjectIds = new Set(payload.projects.map((p) => p.id));

        setFolders((prev) => {
          const nextMap = new Map<string, ProjectFolder>();
          for (const f of prev) {
            if (!lastCloudFolderIdsRef.current.has(f.id) && !incomingFolderIds.has(f.id)) {
              nextMap.set(f.id, f);
            }
          }
          for (const cf of payload.folders) {
            if (!pendingFolderIdsRef.current.has(cf.id)) {
              nextMap.set(cf.id, cf);
            } else {
              const local = prev.find((f) => f.id === cf.id);
              nextMap.set(cf.id, local ?? cf);
            }
          }
          return Array.from(nextMap.values());
        });

        setProjects((prev) => {
          const nextMap = new Map<string, Project>();
          for (const p of prev) {
            if (!lastCloudProjectIdsRef.current.has(p.id) && !incomingProjectIds.has(p.id)) {
              nextMap.set(p.id, p);
            }
          }
          for (const cp of payload.projects) {
            if (!pendingProjectIdsRef.current.has(cp.id)) {
              nextMap.set(cp.id, cp);
            } else {
              const local = prev.find((p) => p.id === cp.id);
              nextMap.set(cp.id, local ?? cp);
            }
          }
          return Array.from(nextMap.values());
        });

        if (payload.teamMembers && !teamDirtyRef.current) {
          setTeamMembers(payload.teamMembers);
        }

        lastCloudFolderIdsRef.current = incomingFolderIds;
        lastCloudProjectIdsRef.current = incomingProjectIds;
        setCloudStatus('live');
        setCloudError(null);
        setCloudLastSyncedAt(new Date().toISOString());
      },
      (friendlyMessage) => {
        setCloudError(friendlyMessage);
        setCloudStatus('error');
      },
    );

    return () => {
      unsub();
      lastCloudFolderIdsRef.current = new Set();
      lastCloudProjectIdsRef.current = new Set();
    };
  }, [cloudEnabled, cloudUser]);

  const handleToggleCloudEnabled = async (nextEnabled: boolean) => {
    setCloudUploadMessage(null);
    setCloudError(null);
    setCloudEnabled(nextEnabled);
    if (nextEnabled && !auth.currentUser) {
      setCloudStatus('connecting');
      try {
        await signInWithGoogle();
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
          setCloudError('Google sign-in could not complete. Please allow popups and try again.');
        }
        setCloudStatus('signed_out');
      }
    } else if (!nextEnabled) {
      setCloudStatus('off');
      showToast('Live Updates turned off. Your items remain saved locally.');
    }
  };

  const handleCloudSignIn = async () => {
    setCloudError(null);
    setCloudStatus('connecting');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
        setCloudError('Google sign-in could not complete. Please allow popups and try again.');
      }
      setCloudStatus('signed_out');
    }
  };

  const handleCloudSignOut = async () => {
    setCloudUploadMessage(null);
    try {
      await signOutFirebase();
      setCloudUser(null);
      setCloudStatus('signed_out');
      showToast('Signed out of Firebase. Local copy remains safe in this browser.');
    } catch {
      setCloudError('Failed to sign out. Please try again.');
    }
  };

  const handleUploadLocalItems = async () => {
    if (!cloudUser) return;
    setIsUploadingCloud(true);
    setCloudUploadMessage(null);
    setCloudError(null);
    try {
      const result = await uploadLocalWorkspaceToCloud(
        cloudUser,
        projectsRef.current,
        foldersRef.current,
        teamMembersRef.current,
      );
      setCloudUploadMessage(
        `Uploaded ${result.projectsUploaded} project${result.projectsUploaded === 1 ? '' : 's'} and ${result.foldersUploaded} folder${result.foldersUploaded === 1 ? '' : 's'} to Live Updates.`,
      );
      setCloudLastSyncedAt(new Date().toISOString());
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('quota exceeded')) {
        setCloudError(
          'Daily Firebase free-tier quota was reached. Try again after midnight Pacific.',
        );
      } else {
        setCloudError('Some items could not be uploaded. Please check your connection and try again.');
      }
    } finally {
      setIsUploadingCloud(false);
    }
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const handleCreateProject = (newProject: Project) => {
    setProjects((prev) => [newProject, ...prev]);
    markProjectDirty(newProject.id);
    setIsCreateModalOpen(false);
    setActiveProjectId(newProject.id);
  };

  const handleUpdateProject = (updated: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setCoachSessions((prev) =>
      prev.map((s) => syncLinkedProjectToSession(s, updated) ?? s),
    );
    markProjectDirty(updated.id);
  };

  const handleDeleteProject = (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;

    const trashId = `trash-p-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const entry: TrashEntry = {
      kind: 'project',
      id: trashId,
      deletedAt: new Date().toISOString(),
      project: target,
    };

    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setTrash((prev) => [entry, ...prev]);
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
    if (cloudEnabledRef.current && cloudUserRef.current && (!target.cloudOwnerId || target.cloudOwnerId === cloudUserRef.current.uid)) {
      pendingProjectIdsRef.current.delete(projectId);
      void deleteCloudProject(cloudUserRef.current.uid, projectId).catch(() => {});
    }

    showToast(`Moved "${target.title}" to Trash.`, () => {
      handleRestoreTrash(trashId);
    });
  };

  const handleDeleteTask = (projectId: string, task: ProjectTask) => {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    const trashId = `trash-t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const entry: TrashEntry = {
      kind: 'task',
      id: trashId,
      deletedAt: new Date().toISOString(),
      projectId: project.id,
      projectTitle: project.title,
      task,
    };

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tasks: p.tasks.filter((t) => t.id !== task.id),
              updatedAt: new Date().toISOString(),
            }
          : p,
      ),
    );
    setTrash((prev) => [entry, ...prev]);
    markProjectDirty(projectId);

    showToast(`Moved task "${task.title}" to Trash.`, () => {
      handleRestoreTrash(trashId);
    });
  };

  const handleRestoreTrash = (trashId: string) => {
    setTrash((currentTrash) => {
      const entry = currentTrash.find((e) => e.id === trashId);
      if (!entry) return currentTrash;

      if (entry.kind === 'project') {
        setProjects((prev) =>
          prev.some((p) => p.id === entry.project.id) ? prev : [entry.project, ...prev],
        );
        markProjectDirty(entry.project.id);
      } else {
        setProjects((prev) => {
          const exists = prev.some((p) => p.id === entry.projectId);
          if (!exists) return prev;
          return prev.map((p) =>
            p.id === entry.projectId
              ? p.tasks.some((t) => t.id === entry.task.id)
                ? p
                : { ...p, tasks: [entry.task, ...p.tasks], updatedAt: new Date().toISOString() }
              : p,
          );
        });
        markProjectDirty(entry.projectId);
      }

      return currentTrash.filter((e) => e.id !== trashId);
    });
    setToast(null);
  };

  const handlePermanentDeleteTrash = (trashId: string) => {
    setTrash((prev) => prev.filter((e) => e.id !== trashId));
  };

  const handleEmptyTrash = () => {
    setTrash([]);
    showToast('Trash emptied.');
  };

  const handleDuplicateProject = (projectId: string) => {
    const target = projectsRef.current.find((p) => p.id === projectId);
    if (!target) return;
    const copy = duplicateProject(target);
    setProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === projectId);
      const next = [...prev];
      next.splice(idx >= 0 ? idx + 1 : 0, 0, copy);
      return next;
    });
    markProjectDirty(copy.id);
    showToast('Project duplicated.');
  };

  const handleConvertCategory = (projectId: string, targetCategory: ProjectCategory) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? convertProjectCategory(p, targetCategory) : p)),
    );
    markProjectDirty(projectId);
  };

  const handleSaveAsTemplate = (project: Project) => {
    const template = createTemplateFromProject(
      project,
      `${project.title} Template`,
      `Saved from ${project.category} project with ${project.tasks.length} tasks.`,
    );
    setTemplates((prev) => [template, ...prev]);
    showToast(`Saved "${template.name}" to Templates.`);
  };

  const handleUseTemplate = (template: ProjectTemplate) => {
    const defaultFolder =
      selectedFolderId !== 'ALL' && selectedFolderId !== 'UNFILED' ? selectedFolderId : null;
    const created = createProjectFromTemplate(template, template.name, defaultFolder);
    setProjects((prev) => [created, ...prev]);
    markProjectDirty(created.id);
    setDashboardView('projects');
    setActiveProjectId(created.id);
    showToast(`Created "${created.title}" from template.`);
  };

  const handleDeleteTemplate = (templateId: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== templateId));
    showToast('Template deleted.');
  };

  const handleToggleTaskDoneGlobal = (projectId: string, taskId: string) => {
    const existing = projects.find((p) => p.id === projectId);
    if (!existing) return;
    const updatedProject: Project = {
      ...existing,
      updatedAt: new Date().toISOString(),
      tasks: existing.tasks.map((t) =>
        t.id === taskId ? { ...t, status: t.status === 'done' ? 'todo' : 'done' } : t,
      ),
    };
    setProjects((prev) => prev.map((p) => (p.id === projectId ? updatedProject : p)));
    setCoachSessions((prev) =>
      prev.map((s) => syncLinkedProjectToSession(s, updatedProject) ?? s),
    );
    markProjectDirty(projectId);
  };

  const handleRescheduleTaskGlobal = (
    projectId: string,
    taskId: string,
    newDueDate: string,
  ) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, dueDate: newDueDate } : t)),
        };
      }),
    );
    markProjectDirty(projectId);
    showToast(`Rescheduled task to ${newDueDate}.`);
  };

  const handleQuickAddTask = (
    projectId: string,
    title: string,
    priority: TaskPriority,
    dueDate: string,
  ) => {
    const newTask: ProjectTask = {
      id: `task-qc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      dueDate,
      priority,
      estimatedTime: '',
      notes: '',
      status: 'todo',
      createdAt: new Date().toISOString(),
      subtasks: [],
    };

    const projectTitle = projects.find((p) => p.id === projectId)?.title ?? 'project';
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? { ...p, tasks: [newTask, ...p.tasks], updatedAt: new Date().toISOString() }
          : p,
      ),
    );
    markProjectDirty(projectId);
    showToast(`Added "${title}" to ${projectTitle}.`);
  };

  const handleSaveFolder = (
    name: string,
    color: FolderColor,
    parentId: string | null,
    sharing: FolderSharingSettings,
    existingId?: string,
  ) => {
    const safeParentId =
      parentId && parentId !== existingId && folders.some((f) => f.id === parentId)
        ? parentId
        : null;

    if (existingId) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === existingId ? { ...f, name, color, parentId: safeParentId, sharing } : f,
        ),
      );
      markFolderDirty(existingId);
      // Cascade updated folder sharing to any owned inheriting projects
      for (const p of projectsRef.current) {
        if (p.folderId && (!p.sharing || p.sharing.mode === 'inherit')) {
          markProjectDirty(p.id);
        }
      }
      return;
    }

    const created: ProjectFolder = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      color,
      parentId: safeParentId,
      sharing,
      createdAt: new Date().toISOString(),
    };
    setFolders((prev) => [...prev, created]);
    markFolderDirty(created.id);
  };

  const handleAddTeamMember = (
    name: string,
    email: string,
    defaultRole: ShareRole,
  ): TeamMember => {
    const created: TeamMember = {
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      email: email.trim(),
      defaultRole,
    };
    setTeamMembers((prev) => [...prev, created]);
    markTeamDirty();
    return created;
  };

  const handleDeleteTeamMember = (memberId: string) => {
    setTeamMembers((prev) => prev.filter((m) => m.id !== memberId));
    markTeamDirty();
    setFolders((prev) =>
      prev.map((f) =>
        f.sharing
          ? {
              ...f,
              sharing: {
                ...f.sharing,
                members: f.sharing.members.filter((m) => m.id !== memberId),
              },
            }
          : f,
      ),
    );
    setProjects((prev) =>
      prev.map((p) =>
        p.sharing
          ? {
              ...p,
              sharing: {
                ...p.sharing,
                members: p.sharing.members.filter((m) => m.id !== memberId),
              },
            }
          : p,
      ),
    );
    for (const f of foldersRef.current) {
      if (f.sharing?.members.some((m) => m.id === memberId)) markFolderDirty(f.id);
    }
    for (const p of projectsRef.current) {
      if (p.sharing?.members.some((m) => m.id === memberId)) markProjectDirty(p.id);
    }
  };

  const handleSaveProjectSharing = (projectId: string, sharing: ProjectSharingSettings) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId ? { ...p, sharing, updatedAt: new Date().toISOString() } : p,
      ),
    );
    markProjectDirty(projectId);
    showToast(
      cloudEnabledRef.current && cloudUserRef.current
        ? 'Project sharing saved and syncing live.'
        : 'Project sharing settings saved locally.',
    );
  };

  const handleSaveFolderSharing = (folderId: string, sharing: FolderSharingSettings) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, sharing } : f)),
    );
    markFolderDirty(folderId);
    // Keep inheriting project access lists in sync with folder auto-share rules
    for (const p of projectsRef.current) {
      if (p.folderId && (!p.sharing || p.sharing.mode === 'inherit')) {
        markProjectDirty(p.id);
      }
    }
    showToast(
      sharing.mode === 'team' && sharing.autoShareChildren
        ? cloudEnabledRef.current && cloudUserRef.current
          ? 'Folder auto-share updated and syncing live.'
          : 'Folder auto-share updated for all inheriting items inside.'
        : cloudEnabledRef.current && cloudUserRef.current
          ? 'Folder sharing saved and syncing live.'
          : 'Folder sharing settings saved locally.',
    );
  };

  const handleDeleteFolder = (folderId: string) => {
    const targetFolder = folders.find((f) => f.id === folderId);
    const promotedParentId = targetFolder?.parentId ?? null;

    // Promote direct child folders and direct projects to parent folder (zero data loss)
    setFolders((prev) =>
      prev
        .filter((f) => f.id !== folderId)
        .map((f) => (f.parentId === folderId ? { ...f, parentId: promotedParentId } : f)),
    );
    setProjects((prev) =>
      prev.map((p) => (p.folderId === folderId ? { ...p, folderId: promotedParentId } : p)),
    );
    if (selectedFolderId === folderId) {
      setSelectedFolderId(promotedParentId ?? 'ALL');
    }
    if (cloudEnabledRef.current && cloudUserRef.current && (!targetFolder?.cloudOwnerId || targetFolder.cloudOwnerId === cloudUserRef.current.uid)) {
      pendingFolderIdsRef.current.delete(folderId);
      void deleteCloudFolder(cloudUserRef.current.uid, folderId).catch(() => {});
    }
    showToast(
      promotedParentId
        ? 'Folder deleted. Contents moved up to parent folder.'
        : 'Folder deleted. Contents moved to All Projects.',
    );
  };

  const handleMoveProjectToFolder = (projectId: string, folderId: string | null) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? { ...p, folderId, updatedAt: new Date().toISOString() }
          : p,
      ),
    );
    markProjectDirty(projectId);
  };

  const coachStepToTask = (step: CoachStep, idx: number, baseIsoDate: string): ProjectTask => {
    const dueDate =
      typeof step.suggestedDueDays === 'number'
        ? addDaysIso(baseIsoDate, Math.max(0, step.suggestedDueDays))
        : '';

    return {
      id: `task-coach-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: step.title,
      dueDate,
      priority: step.priority,
      estimatedTime: step.estimatedTime,
      notes: formatCoachStepNotes(step),
      status: step.completed ? 'done' : 'todo',
      createdAt: new Date().toISOString(),
      coachStepId: step.id,
      subtasks: step.checklist.map((item, subIdx) => ({
        id: `sub-coach-${Date.now()}-${idx}-${subIdx}`,
        title: item,
        done: step.checkedItems.includes(subIdx),
      })),
    };
  };

  const coachSourcesToLinks = (sources: CoachSource[]): ProjectLink[] => {
    const result: ProjectLink[] = [];
    for (let idx = 0; idx < sources.length; idx += 1) {
      const src = sources[idx];
      const safeUrl = sanitizeExternalUrl(src.url);
      if (!safeUrl) continue;
      result.push({
        id: `link-coach-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        label: src.title || safeUrl,
        url: safeUrl,
        tag: 'Reference',
      });
    }
    return result;
  };

  const createLinkedProjectFromSession = (
    session: CoachSession,
    targetCategory?: ProjectCategory,
    openAfterCreate = true,
  ) => {
    const category = targetCategory ?? session.category;
    const nowIso = new Date().toISOString();
    const todayIso = toLocalDateIso(new Date());
    const defaultFolder =
      selectedFolderId !== 'ALL' && selectedFolderId !== 'UNFILED' ? selectedFolderId : null;

    let presetDetails = createDefaultPresetDetails(category);
    if (category === 'Project' && session.inputs) {
      const pd = presetDetails as ProjectPresetDetails;
      presetDetails = {
        ...pd,
        ...(session.inputs.objectiveStatement?.trim()
          ? { objectiveScopeSummary: session.inputs.objectiveStatement.trim() }
          : {}),
        ...(session.inputs.measurableOutcomes?.trim()
          ? { primarySuccessMetric: session.inputs.measurableOutcomes.trim() }
          : {}),
      };
    }

    const newProject: Project = {
      id: `proj-coach-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: session.goal.slice(0, 80),
      category,
      status: 'Planning',
      folderId: defaultFolder,
      presetDetails,
      budget: createDefaultBudget(false, 0),
      supplies: createDefaultSupplies(false),
      files: [],
      tasks: session.steps.map((s, idx) => coachStepToTask(s, idx, todayIso)),
      notesContent: formatCoachBriefBlock(session),
      links: coachSourcesToLinks(session.sources),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setProjects((prev) => [newProject, ...prev]);
    setCoachSessions((prev) =>
      prev.map((s) =>
        s.id === session.id ? { ...s, linkedProjectId: newProject.id, updatedAt: nowIso } : s,
      ),
    );
    markProjectDirty(newProject.id);

    if (openAfterCreate) {
      setActiveCoachSessionId(null);
      setDashboardView('projects');
      setActiveProjectId(newProject.id);
      showToast(`Created & linked ${category.toLowerCase()} "${newProject.title}".`);
    } else {
      showToast(`Coach plan created & linked in Projects dashboard.`);
    }
  };

  const handleCreateCoachSession = (
    session: CoachSession,
    autoCreateCategory?: ProjectCategory,
  ) => {
    setCoachSessions((prev) => [session, ...prev]);
    if (autoCreateCategory) {
      createLinkedProjectFromSession(session, autoCreateCategory, false);
    }
  };

  const handleUpdateCoachSession = (updated: CoachSession) => {
    setCoachSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    if (updated.linkedProjectId) {
      const targetId = updated.linkedProjectId;
      setProjects((prev) => {
        if (!prev.some((p) => p.id === targetId)) return prev;
        return prev.map((p) =>
          p.id === targetId ? syncSessionToLinkedProject(p, updated) : p,
        );
      });
      markProjectDirty(targetId);
    }
  };

  const handleDeleteCoachSession = (sessionId: string) => {
    setCoachSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeCoachSessionId === sessionId) {
      setActiveCoachSessionId(null);
    }
    showToast('Coach plan deleted.');
  };

  const handleSaveCustomPlaybook = (playbook: OfflinePlaybook) => {
    setCustomPlaybooks((prev) => [playbook, ...prev]);
    showToast(`Saved "${playbook.title}" to offline playbooks.`);
  };

  const handleDeleteCustomPlaybook = (playbookId: string) => {
    setCustomPlaybooks((prev) => prev.filter((pb) => pb.id !== playbookId));
    showToast('Saved playbook deleted.');
  };

  const handleCreateProjectFromCoach = (
    session: CoachSession,
    targetCategory?: ProjectCategory,
  ) => {
    createLinkedProjectFromSession(session, targetCategory, true);
  };

  const handleAddCoachStepsToProject = (
    projectId: string,
    steps: CoachStep[],
    sources: CoachSource[],
    includeSourcesAsLinks: boolean,
  ) => {
    const todayIso = toLocalDateIso(new Date());
    const newTasks = steps.map((s, idx) => coachStepToTask(s, idx, todayIso));
    const incomingLinks = includeSourcesAsLinks ? coachSourcesToLinks(sources) : [];

    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        const existingUrls = new Set((p.links || []).map((l) => l.url));
        const mergedLinks = [
          ...(p.links || []),
          ...incomingLinks.filter((l) => !existingUrls.has(l.url)),
        ];
        return {
          ...p,
          tasks: [...newTasks, ...p.tasks],
          links: mergedLinks,
          updatedAt: new Date().toISOString(),
        };
      }),
    );
    markProjectDirty(projectId);
    showToast(`Added ${steps.length} ${steps.length === 1 ? 'step' : 'steps'} to project.`);
  };

  const handleCreateBoard = (title: string, projectId?: string | null): WhiteboardBoard => {
    const now = new Date().toISOString();
    const created: WhiteboardBoard = {
      id: `board-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || `Board ${boards.length + 1}`,
      projectId: projectId ?? null,
      background: 'dots',
      elements: [],
      createdAt: now,
      updatedAt: now,
    };
    setBoards((prev) => [...prev, created]);
    return created;
  };

  const handleUpdateBoard = (updated: WhiteboardBoard) => {
    setBoards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleDuplicateBoard = (boardId: string) => {
    const source = boards.find((b) => b.id === boardId);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: WhiteboardBoard = {
      ...source,
      id: `board-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${source.title} (Copy)`,
      elements: JSON.parse(JSON.stringify(source.elements)) as WhiteboardBoard['elements'],
      createdAt: now,
      updatedAt: now,
    };
    setBoards((prev) => [...prev, copy]);
    setActiveBoardId(copy.id);
    showToast('Whiteboard duplicated.');
  };

  const handleDeleteBoard = (boardId: string) => {
    setBoards((prev) => {
      const next = prev.filter((b) => b.id !== boardId);
      if (activeBoardId === boardId) {
        setActiveBoardId(next[0]?.id ?? null);
      }
      return next;
    });
    showToast('Whiteboard deleted.');
  };

  const handleImportBackup = (
    importedProjects: Project[],
    importedFolders?: ProjectFolder[],
    importedTemplates?: ProjectTemplate[],
    importedCoachSessions?: CoachSession[],
    importedPlaybooks?: OfflinePlaybook[],
    importedBoards?: WhiteboardBoard[],
    importedTeamMembers?: TeamMember[],
  ) => {
    setProjects(normalizeProjects(importedProjects));
    if (importedFolders) {
      setFolders(normalizeFolders(importedFolders));
    }
    if (importedTemplates) {
      setTemplates(importedTemplates);
    }
    if (importedCoachSessions) {
      setCoachSessions(importedCoachSessions);
    }
    if (importedPlaybooks) {
      setCustomPlaybooks(importedPlaybooks);
    }
    if (importedBoards) {
      setBoards(importedBoards);
      setActiveBoardId(importedBoards[0]?.id ?? null);
    }
    if (importedTeamMembers) {
      setTeamMembers(normalizeTeamMembers(importedTeamMembers));
    }
    setSelectedFolderId('ALL');
    setActiveProjectId(null);
  };

  const handleRestoreSamples = () => {
    setProjects(SAMPLE_PROJECTS);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {activeProject ? (
        <ProjectWorkspace
          project={activeProject}
          allProjects={projects}
          folders={folders}
          teamMembers={teamMembers}
          coachSessions={coachSessions}
          customPlaybooks={customPlaybooks}
          theme={theme}
          cloudEnabled={cloudEnabled}
          cloudUserEmail={cloudUser?.email ?? null}
          onOpenLiveUpdates={() => setIsLiveUpdatesOpen(true)}
          onToggleTheme={toggleTheme}
          onBackHome={() => setActiveProjectId(null)}
          onUpdateProject={handleUpdateProject}
          onSaveProjectSharing={handleSaveProjectSharing}
          onSaveFolderSharing={handleSaveFolderSharing}
          onAddTeamMember={handleAddTeamMember}
          onDeleteTeamMember={handleDeleteTeamMember}
          onConvertCategory={handleConvertCategory}
          onDeleteTask={handleDeleteTask}
          onSaveAsTemplate={handleSaveAsTemplate}
          onOpenCommandPalette={() => setPaletteState({ open: true, mode: 'commands' })}
          onCreateCoachSession={handleCreateCoachSession}
          onUpdateCoachSession={handleUpdateCoachSession}
          onDeleteCoachSession={handleDeleteCoachSession}
          onCreateProjectFromCoach={handleCreateProjectFromCoach}
          onAddCoachStepsToProject={handleAddCoachStepsToProject}
          onSavePlaybook={handleSaveCustomPlaybook}
          onDeleteCustomPlaybook={handleDeleteCustomPlaybook}
        />
      ) : (
        <HomeDashboard
          projects={projects}
          folders={folders}
          teamMembers={teamMembers}
          templates={templates}
          trash={trash}
          coachSessions={coachSessions}
          customPlaybooks={customPlaybooks}
          activeCoachSessionId={activeCoachSessionId}
          boards={boards}
          activeBoardId={activeBoardId}
          activeView={dashboardView}
          selectedFolderId={selectedFolderId}
          theme={theme}
          cloudEnabled={cloudEnabled}
          cloudUserEmail={cloudUser?.email ?? null}
          cloudStatus={cloudStatus}
          onOpenLiveUpdates={() => setIsLiveUpdatesOpen(true)}
          onToggleTheme={toggleTheme}
          onChangeView={setDashboardView}
          onSelectFolder={setSelectedFolderId}
          onSaveFolder={handleSaveFolder}
          onDeleteFolder={handleDeleteFolder}
          onMoveProjectToFolder={handleMoveProjectToFolder}
          onSaveProjectSharing={handleSaveProjectSharing}
          onSaveFolderSharing={handleSaveFolderSharing}
          onAddTeamMember={handleAddTeamMember}
          onDeleteTeamMember={handleDeleteTeamMember}
          onOpenProject={(id) => setActiveProjectId(id)}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onOpenCommandPalette={(mode = 'commands') => setPaletteState({ open: true, mode })}
          onDeleteProject={handleDeleteProject}
          onDuplicateProject={handleDuplicateProject}
          onConvertCategory={handleConvertCategory}
          onSaveAsTemplate={handleSaveAsTemplate}
          onUseTemplate={handleUseTemplate}
          onDeleteTemplate={handleDeleteTemplate}
          onToggleTaskDone={handleToggleTaskDoneGlobal}
          onRescheduleTask={handleRescheduleTaskGlobal}
          onQuickAddTask={handleQuickAddTask}
          onRestoreTrash={handleRestoreTrash}
          onPermanentDeleteTrash={handlePermanentDeleteTrash}
          onEmptyTrash={handleEmptyTrash}
          onSelectCoachSessionId={setActiveCoachSessionId}
          onCreateCoachSession={handleCreateCoachSession}
          onUpdateCoachSession={handleUpdateCoachSession}
          onDeleteCoachSession={handleDeleteCoachSession}
          onCreateProjectFromCoach={handleCreateProjectFromCoach}
          onAddCoachStepsToProject={handleAddCoachStepsToProject}
          onSavePlaybook={handleSaveCustomPlaybook}
          onDeleteCustomPlaybook={handleDeleteCustomPlaybook}
          onSelectBoardId={setActiveBoardId}
          onCreateBoard={handleCreateBoard}
          onUpdateBoard={handleUpdateBoard}
          onDuplicateBoard={handleDuplicateBoard}
          onDeleteBoard={handleDeleteBoard}
          onImportBackup={handleImportBackup}
          onRestoreSamples={handleRestoreSamples}
        />
      )}

      {isCreateModalOpen && (
        <CreateProjectModal
          folders={folders}
          teamMembers={teamMembers}
          defaultFolderId={selectedFolderId}
          onClose={() => setIsCreateModalOpen(false)}
          onCreate={handleCreateProject}
          onAddTeamMember={handleAddTeamMember}
          onDeleteTeamMember={handleDeleteTeamMember}
        />
      )}

      {paletteState.open && (
        <CommandPalette
          initialMode={paletteState.mode}
          projects={projects}
          folders={folders}
          theme={theme}
          activeProjectId={activeProjectId}
          onClose={() => setPaletteState({ open: false, mode: 'commands' })}
          onOpenProject={(id) => setActiveProjectId(id)}
          onNavigateView={(view) => {
            setActiveProjectId(null);
            setDashboardView(view);
          }}
          onSelectFolder={setSelectedFolderId}
          onCreateProject={() => setIsCreateModalOpen(true)}
          onToggleTheme={toggleTheme}
          onQuickAddTask={handleQuickAddTask}
        />
      )}

      {isLiveUpdatesOpen && (
        <LiveUpdatesModal
          cloudState={{
            enabled: cloudEnabled,
            user: cloudUser,
            status: cloudStatus,
            error: cloudError,
            lastSyncedAt: cloudLastSyncedAt,
            ...cloudCounts,
          }}
          localProjectCount={projects.length}
          localFolderCount={folders.length}
          isUploading={isUploadingCloud}
          uploadMessage={cloudUploadMessage}
          onClose={() => setIsLiveUpdatesOpen(false)}
          onToggleEnabled={handleToggleCloudEnabled}
          onSignIn={handleCloudSignIn}
          onSignOut={handleCloudSignOut}
          onUploadLocalItems={handleUploadLocalItems}
        />
      )}

      {toast && (
        <UndoToast
          message={toast.message}
          onUndo={toast.onUndo}
          onDismiss={() => setToast(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
