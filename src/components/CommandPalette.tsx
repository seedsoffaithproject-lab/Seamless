import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  Compass,
  Folder,
  FolderPlus,
  LayoutGrid,
  LayoutTemplate,
  Moon,
  PenTool,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META, TASK_PRIORITIES } from '../constants/categories';
import type {
  DashboardView,
  Project,
  ProjectFolder,
  TaskPriority,
} from '../types/project';
import { CategoryIcon } from './CategoryIcon';

interface CommandPaletteProps {
  initialMode?: 'commands' | 'quick_task';
  projects: Project[];
  folders: ProjectFolder[];
  theme: 'light' | 'dark';
  activeProjectId: string | null;
  onClose: () => void;
  onOpenProject: (projectId: string) => void;
  onNavigateView: (view: DashboardView) => void;
  onSelectFolder: (folderId: string) => void;
  onCreateProject: () => void;
  onToggleTheme: () => void;
  onQuickAddTask: (
    projectId: string,
    title: string,
    priority: TaskPriority,
    dueDate: string,
  ) => void;
}

export function CommandPalette({
  initialMode = 'commands',
  projects,
  folders,
  theme,
  activeProjectId,
  onClose,
  onOpenProject,
  onNavigateView,
  onSelectFolder,
  onCreateProject,
  onToggleTheme,
  onQuickAddTask,
}: CommandPaletteProps) {
  const [mode, setMode] = useState<'commands' | 'quick_task'>(initialMode);
  const [query, setQuery] = useState('');

  // Quick capture task state
  const [taskProjectId, setTaskProjectId] = useState(
    activeProjectId || projects.find((p) => p.status !== 'Completed')?.id || projects[0]?.id || '',
  );
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('Medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const matchedProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects.slice(0, 6);
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q),
    );
  }, [projects, query]);

  const matchedFolders = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return folders.slice(0, 4);
    return folders.filter((f) => f.name.toLowerCase().includes(q));
  }, [folders, query]);

  const handleQuickCaptureSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!taskProjectId) {
      setError('Create a project first before adding a task.');
      return;
    }
    const trimmed = taskTitle.trim();
    if (!trimmed) {
      setError('Enter a task title.');
      return;
    }
    onQuickAddTask(taskProjectId, trimmed, taskPriority, taskDueDate);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-xs p-4 pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mode Switch Header */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-950/40">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('commands')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                mode === 'commands'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Jump &amp; Actions
            </button>
            <button
              type="button"
              onClick={() => setMode('quick_task')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                mode === 'quick_task'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Quick Capture Task
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close palette"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'commands' ? (
          <div>
            <div className="relative border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a project, folder, or view..."
                className="w-full bg-transparent pl-11 pr-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2 space-y-3">
              {/* Quick Actions */}
              <div>
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Quick Actions
                </p>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setMode('quick_task')}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                  >
                    <Plus className="w-4 h-4 text-blue-500" />
                    <span>Quick Capture a Task into any Project</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCreateProject();
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                  >
                    <FolderPlus className="w-4 h-4 text-emerald-500" />
                    <span>Create New Project</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-slate-500" />
                    )}
                    <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode</span>
                  </button>
                </div>
              </div>

              {/* Navigation Views */}
              <div>
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Views
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 px-1">
                  {(
                    [
                      { id: 'projects', label: 'Projects', icon: LayoutGrid },
                      { id: 'today', label: 'Today', icon: CalendarClock },
                      { id: 'calendar', label: 'Calendar', icon: Calendar },
                      { id: 'brainstorm', label: 'Brainstorm', icon: PenTool },
                      { id: 'coach', label: 'Coach', icon: Compass },
                      { id: 'templates', label: 'Templates', icon: LayoutTemplate },
                      { id: 'trash', label: 'Trash', icon: Trash2 },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigateView(item.id);
                          onClose();
                        }}
                        className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Icon className="w-3.5 h-3.5 text-slate-400" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Matching Projects */}
              {matchedProjects.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Projects
                  </p>
                  <div className="space-y-0.5">
                    {matchedProjects.map((p) => {
                      const meta = CATEGORY_META[p.category];
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onOpenProject(p.id);
                            onClose();
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span className={`p-1 rounded ${meta.bgTint} ${meta.textAccent}`}>
                              <CategoryIcon category={p.category} className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                              {p.title}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
                            <span>{p.status}</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Folders */}
              {matchedFolders.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Folders
                  </p>
                  <div className="space-y-0.5">
                    {matchedFolders.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onSelectFolder(f.id);
                          onNavigateView('projects');
                          onClose();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                      >
                        <Folder className="w-3.5 h-3.5 text-slate-400" />
                        <span>{f.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleQuickCaptureSubmit} className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Task Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                autoFocus
                value={taskTitle}
                onChange={(e) => {
                  setTaskTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="What needs to get done?"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
              {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Project
                </label>
                <select
                  value={taskProjectId}
                  onChange={(e) => setTaskProjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  {projects.length === 0 ? (
                    <option value="">No projects yet</option>
                  ) : (
                    projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.category}] {p.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Due Date (optional)
                </label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Priority
                </label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
