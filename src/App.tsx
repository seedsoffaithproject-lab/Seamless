import { useEffect, useMemo, useState } from 'react';
import { CreateProjectModal } from './components/CreateProjectModal';
import { HomeDashboard } from './components/HomeDashboard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import {
  convertProjectCategory,
  createDefaultBudget,
  duplicateProject,
} from './constants/categories';
import { SAMPLE_PROJECTS } from './data/sampleProjects';
import type { EventPresetDetails, Project, ProjectCategory } from './types/project';

const PROJECTS_STORAGE_KEY = 'nexusplan_projects_v1';
const THEME_STORAGE_KEY = 'nexusplan_theme_v1';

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
      presetDetails,
      budget: budget
        ? {
            enabled: Boolean(budget.enabled),
            totalBudget: Number(budget.totalBudget) || 0,
            items: Array.isArray(budget.items) ? budget.items : [],
          }
        : createDefaultBudget(false, 0),
      tasks: (p.tasks || []).map((t) => ({
        ...t,
        estimatedTime: t.estimatedTime ?? '',
      })),
    };
  });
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

export default function App() {
  const [projects, setProjects] = useState<Project[]>(loadInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);

  // Sync projects to localStorage automatically
  useEffect(() => {
    try {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [projects]);

  // Sync theme class on <html> and localStorage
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

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const handleCreateProject = (newProject: Project) => {
    setProjects((prev) => [newProject, ...prev]);
    setIsCreateModalOpen(false);
    setActiveProjectId(newProject.id);
  };

  const handleUpdateProject = (updated: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
  };

  const handleDuplicateProject = (projectId: string) => {
    setProjects((prev) => {
      const target = prev.find((p) => p.id === projectId);
      if (!target) return prev;
      const copy = duplicateProject(target);
      const idx = prev.findIndex((p) => p.id === projectId);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleConvertCategory = (projectId: string, targetCategory: ProjectCategory) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? convertProjectCategory(p, targetCategory) : p)),
    );
  };

  const handleImportProjects = (imported: Project[]) => {
    setProjects(normalizeProjects(imported));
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
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackHome={() => setActiveProjectId(null)}
          onUpdateProject={handleUpdateProject}
          onConvertCategory={handleConvertCategory}
        />
      ) : (
        <HomeDashboard
          projects={projects}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenProject={(id) => setActiveProjectId(id)}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onDeleteProject={handleDeleteProject}
          onDuplicateProject={handleDuplicateProject}
          onConvertCategory={handleConvertCategory}
          onImportProjects={handleImportProjects}
          onRestoreSamples={handleRestoreSamples}
        />
      )}

      {isCreateModalOpen && (
        <CreateProjectModal
          onClose={() => setIsCreateModalOpen(false)}
          onCreate={handleCreateProject}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
