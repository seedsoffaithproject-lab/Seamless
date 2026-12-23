import { useMemo, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Columns3,
  GripVertical,
  List,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { CATEGORY_META, TASK_STATUS_COLUMNS } from '../constants/categories';
import {
  PRIORITY_RANK,
  extractDateIso,
  isDueWithinDays,
  isOverdue,
  toLocalDateIso,
} from '../utils/dateAndExport';
import type { ProjectCategory, ProjectTask, Subtask, TaskPriority, TaskStatus } from '../types/project';
import { TaskFormModal } from './TaskFormModal';

interface TaskBoardProps {
  category: ProjectCategory;
  tasks: ProjectTask[];
  onChangeTasks: (nextTasks: ProjectTask[]) => void;
  onDeleteTask?: (task: ProjectTask) => void;
}

type ViewMode = 'list' | 'kanban';
type TaskFilterMode = 'all' | 'overdue' | 'week' | 'high';
type TaskSortMode = 'manual' | 'due_asc' | 'priority_desc' | 'newest';

const ACTIVE_TASK_LIMIT = 5;

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  High: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
};

const ACTIVE_COLUMNS = TASK_STATUS_COLUMNS.filter((c) => c.id !== 'done');

export function TaskBoard({ category, tasks, onChangeTasks, onDeleteTask }: TaskBoardProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [showAllActive, setShowAllActive] = useState(false);
  const [isCompletedOpen, setIsCompletedOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<TaskFilterMode>('all');
  const [sortMode, setSortMode] = useState<TaskSortMode>('manual');
  const [searchText, setSearchText] = useState('');
  const [expandedSubtasks, setExpandedSubtasks] = useState<Record<string, boolean>>({});
  const [inlineSubtaskDrafts, setInlineSubtaskDrafts] = useState<Record<string, string>>({});

  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [defaultModalStatus, setDefaultModalStatus] = useState<TaskStatus>('todo');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);

  const meta = CATEGORY_META[category];
  const todayIso = toLocalDateIso();

  const rawActiveTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.status === 'done'), [tasks]);

  const isFilteredOrSorted =
    filterMode !== 'all' || sortMode !== 'manual' || Boolean(searchText.trim());

  const activeTasks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const filtered = rawActiveTasks.filter((t) => {
      if (filterMode === 'overdue') {
        const d = extractDateIso(t.dueDate);
        if (!isOverdue(d, todayIso)) return false;
      } else if (filterMode === 'week') {
        const d = extractDateIso(t.dueDate);
        if (!isDueWithinDays(d, 7, todayIso)) return false;
      } else if (filterMode === 'high') {
        if (t.priority !== 'High' && t.priority !== 'Urgent') return false;
      }
      if (q) {
        const inTitle = t.title.toLowerCase().includes(q);
        const inNotes = t.notes.toLowerCase().includes(q);
        const inSub = (t.subtasks ?? []).some((s) => s.title.toLowerCase().includes(q));
        if (!inTitle && !inNotes && !inSub) return false;
      }
      return true;
    });

    if (sortMode === 'manual') return filtered;
    const copy = [...filtered];
    if (sortMode === 'due_asc') {
      copy.sort((a, b) => {
        const da = extractDateIso(a.dueDate) || '9999-12-31';
        const db = extractDateIso(b.dueDate) || '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      });
    } else if (sortMode === 'priority_desc') {
      copy.sort((a, b) => {
        const diff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        if (diff !== 0) return diff;
        const da = extractDateIso(a.dueDate) || '9999-12-31';
        const db = extractDateIso(b.dueDate) || '9999-12-31';
        return da.localeCompare(db);
      });
    } else if (sortMode === 'newest') {
      copy.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }
    return copy;
  }, [rawActiveTasks, filterMode, sortMode, searchText, todayIso]);

  const overdueCount = useMemo(
    () => rawActiveTasks.filter((t) => isOverdue(extractDateIso(t.dueDate), todayIso)).length,
    [rawActiveTasks, todayIso],
  );

  // Keep focused 5-task default view when unfiltered/manual; expand all when searching/filtering/sorting or toggled
  const visibleActiveTasks =
    showAllActive || isFilteredOrSorted
      ? activeTasks
      : activeTasks.slice(0, ACTIVE_TASK_LIMIT);
  const hasMoreActive = !isFilteredOrSorted && activeTasks.length > ACTIVE_TASK_LIMIT;

  const completedCount = completedTasks.length;
  const percent = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  const openAddModal = (status: TaskStatus = 'todo') => {
    setEditingTask(null);
    setDefaultModalStatus(status);
    setIsAddModalOpen(true);
  };

  const handleSaveTask = (data: Omit<ProjectTask, 'id'>, existingId?: string) => {
    if (existingId) {
      onChangeTasks(
        tasks.map((t) => (t.id === existingId ? { ...t, ...data } : t)),
      );
    } else {
      const created: ProjectTask = {
        ...data,
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      onChangeTasks([created, ...tasks]);
    }
    setIsAddModalOpen(false);
    setEditingTask(null);
  };

  const handleDelete = (task: ProjectTask) => {
    if (onDeleteTask) {
      onDeleteTask(task);
    } else {
      onChangeTasks(tasks.filter((t) => t.id !== task.id));
    }
  };

  const handleStatusChange = (taskId: string, status: TaskStatus) => {
    onChangeTasks(tasks.map((t) => (t.id === taskId ? { ...t, status } : t)));
  };

  const handleToggleDone = (task: ProjectTask) => {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    handleStatusChange(task.id, nextStatus);
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    onChangeTasks(
      tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          subtasks: (t.subtasks ?? []).map((s) =>
            s.id === subtaskId ? { ...s, done: !s.done } : s,
          ),
        };
      }),
    );
  };

  const handleAddInlineSubtask = (taskId: string) => {
    const text = (inlineSubtaskDrafts[taskId] || '').trim();
    if (!text) return;
    const sub: Subtask = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: text,
      done: false,
    };
    onChangeTasks(
      tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: [...(t.subtasks ?? []), sub] } : t,
      ),
    );
    setInlineSubtaskDrafts((prev) => ({ ...prev, [taskId]: '' }));
    setExpandedSubtasks((prev) => ({ ...prev, [taskId]: true }));
  };

  const handleDeleteSubtask = (taskId: string, subtaskId: string) => {
    onChangeTasks(
      tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          subtasks: (t.subtasks ?? []).filter((s) => s.id !== subtaskId),
        };
      }),
    );
  };

  const moveActiveTaskStep = (taskId: string, direction: -1 | 1) => {
    if (isFilteredOrSorted) return;
    const activeIdx = rawActiveTasks.findIndex((t) => t.id === taskId);
    if (activeIdx === -1) return;
    const targetActiveIdx = activeIdx + direction;
    if (targetActiveIdx < 0 || targetActiveIdx >= rawActiveTasks.length) return;

    const neighborTask = rawActiveTasks[targetActiveIdx];
    const sourceMasterIdx = tasks.findIndex((t) => t.id === taskId);
    const targetMasterIdx = tasks.findIndex((t) => t.id === neighborTask.id);
    if (sourceMasterIdx === -1 || targetMasterIdx === -1) return;

    const copy = [...tasks];
    const [moved] = copy.splice(sourceMasterIdx, 1);
    const adjustedTargetIdx = copy.findIndex((t) => t.id === neighborTask.id);
    const insertIdx = direction > 0 ? adjustedTargetIdx + 1 : adjustedTargetIdx;
    copy.splice(insertIdx, 0, moved);
    onChangeTasks(copy);
  };

  const handleDragStart = (e: DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setDragOverTaskId(null);
  };

  const handleDropOnTask = (e: DragEvent, targetTaskId: string, targetStatus?: TaskStatus) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetTaskId) {
      handleDragEnd();
      return;
    }

    const sourceIdx = tasks.findIndex((t) => t.id === sourceId);
    const targetIdx = tasks.findIndex((t) => t.id === targetTaskId);
    if (sourceIdx === -1 || targetIdx === -1) {
      handleDragEnd();
      return;
    }

    const copy = [...tasks];
    const [moved] = copy.splice(sourceIdx, 1);
    const updatedMoved = targetStatus ? { ...moved, status: targetStatus } : moved;
    const adjustedTargetIdx = copy.findIndex((t) => t.id === targetTaskId);
    copy.splice(adjustedTargetIdx, 0, updatedMoved);
    onChangeTasks(copy);
    handleDragEnd();
  };

  const handleDropOnColumn = (e: DragEvent, columnStatus: TaskStatus) => {
    e.preventDefault();
    const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
    if (!sourceId) {
      handleDragEnd();
      return;
    }

    const sourceIdx = tasks.findIndex((t) => t.id === sourceId);
    if (sourceIdx === -1) {
      handleDragEnd();
      return;
    }

    const copy = [...tasks];
    const [moved] = copy.splice(sourceIdx, 1);
    copy.unshift({ ...moved, status: columnStatus });
    onChangeTasks(copy);
    handleDragEnd();
  };

  const renderSubtaskToggle = (task: ProjectTask) => {
    const subs = task.subtasks ?? [];
    const done = subs.filter((s) => s.done).length;
    const isOpen = Boolean(expandedSubtasks[task.id]);
    return (
      <button
        type="button"
        onClick={() => setExpandedSubtasks((prev) => ({ ...prev, [task.id]: !prev[task.id] }))}
        aria-expanded={isOpen}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
        title="Toggle subtasks checklist"
      >
        <ListChecks className="w-3 h-3" aria-hidden="true" />
        <span>{subs.length > 0 ? `${done}/${subs.length}` : '+sub'}</span>
      </button>
    );
  };

  const renderSubtaskDrawer = (task: ProjectTask) => {
    if (!expandedSubtasks[task.id]) return null;
    const subs = task.subtasks ?? [];
    return (
      <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
        {subs.map((s) => (
          <div key={s.id} className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleToggleSubtask(task.id, s.id)}
              aria-label={s.done ? `Mark subtask "${s.title}" incomplete` : `Mark subtask "${s.title}" complete`}
              className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                s.done
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
              }`}
            >
              {s.done && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
            </button>
            <span
              className={`flex-1 ${
                s.done
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {s.title}
            </span>
            <button
              type="button"
              onClick={() => handleDeleteSubtask(task.id, s.id)}
              aria-label={`Delete subtask "${s.title}"`}
              className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-1.5 pt-1">
          <input
            type="text"
            value={inlineSubtaskDrafts[task.id] || ''}
            onChange={(e) =>
              setInlineSubtaskDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddInlineSubtask(task.id);
              }
            }}
            placeholder="Add subtask..."
            className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleAddInlineSubtask(task.id)}
            className="px-2 py-1 rounded text-[11px] font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Task &amp; Workflow Board
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {rawActiveTasks.length} active
              {overdueCount > 0 && (
                <span className="text-rose-600 dark:text-rose-400 font-medium">
                  {' '}· {overdueCount} overdue
                </span>
              )}{' '}
              · {completedCount} of {tasks.length} completed ({percent}%)
            </p>
          </div>
          <div className="hidden sm:block w-28 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${meta.progressFill}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div
            role="group"
            aria-label="Task view mode"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openAddModal('todo')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Sort & Filter Bar (shown when there are active tasks) */}
      {rawActiveTasks.length > 0 && (
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Active' },
                { id: 'overdue', label: overdueCount > 0 ? `Overdue (${overdueCount})` : 'Overdue' },
                { id: 'week', label: 'Due 7d' },
                { id: 'high', label: 'High / Urgent' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  filterMode === opt.id
                    ? opt.id === 'overdue' && overdueCount > 0
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Filter tasks..."
                aria-label="Filter tasks"
                className="w-36 sm:w-44 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-7 pr-2 py-1 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <select
              aria-label="Sort tasks"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as TaskSortMode)}
              className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="manual">Sort: Manual</option>
              <option value="due_asc">Sort: Due Date</option>
              <option value="priority_desc">Sort: Priority</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
        </div>
      )}

      {/* Empty State */}
      {tasks.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No tasks added yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add tasks manually above or paste rough notes into AI Auto-Populate to generate a plan.
          </p>
          <button
            type="button"
            onClick={() => openAddModal('todo')}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Task</span>
          </button>
        </div>
      ) : (
        <>
          {rawActiveTasks.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                All tasks are complete
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Add a new task or expand Completed Tasks below to review or reopen finished work.
              </p>
            </div>
          ) : activeTasks.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No active tasks match your current filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilterMode('all');
                  setSearchText('');
                }}
                className="mt-3 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Clear Task Filters
              </button>
            </div>
          ) : viewMode === 'list' ? (
            <div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {visibleActiveTasks.map((task, idx) => {
                  const isDragTarget = dragOverTaskId === task.id && draggedTaskId !== task.id;
                  const taskDateIso = extractDateIso(task.dueDate);
                  const overdue = isOverdue(taskDateIso, todayIso);
                  return (
                    <div
                      key={task.id}
                      draggable={!isFilteredOrSorted}
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => {
                        if (isFilteredOrSorted) return;
                        e.preventDefault();
                        setDragOverTaskId(task.id);
                      }}
                      onDrop={(e) => {
                        if (isFilteredOrSorted) return;
                        handleDropOnTask(e, task.id);
                      }}
                      className={`px-4 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        draggedTaskId === task.id ? 'opacity-50' : ''
                      } ${isDragTarget ? 'border-t-2 border-t-blue-500' : ''}`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {!isFilteredOrSorted && (
                            <span
                              className="mt-1 text-slate-300 dark:text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
                              title="Drag to reorder"
                            >
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleDone(task)}
                            aria-label={`Mark "${task.title}" complete`}
                            className="mt-0.5 w-4.5 h-4.5 rounded border border-slate-300 dark:border-slate-600 hover:border-emerald-500 dark:hover:border-emerald-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          />

                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium leading-snug text-slate-900 dark:text-slate-100">
                              {task.title}
                            </p>
                            {task.notes && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                                {task.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 pl-10 sm:pl-0 shrink-0">
                          {renderSubtaskToggle(task)}

                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border whitespace-nowrap ${PRIORITY_STYLES[task.priority]}`}
                          >
                            {task.priority}
                          </span>

                          {task.estimatedTime && (
                            <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>{task.estimatedTime}</span>
                            </span>
                          )}

                          <span
                            className={`text-xs font-mono tabular-nums min-w-[84px] ${
                              overdue
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {task.dueDate || 'No due date'}
                          </span>

                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(e) => handleStatusChange(task.id, e.target.value as TaskStatus)}
                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
                          >
                            {TASK_STATUS_COLUMNS.map((col) => (
                              <option key={col.id} value={col.id}>
                                {col.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-0.5">
                            {!isFilteredOrSorted && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveActiveTaskStep(task.id, -1)}
                                  aria-label="Move task up"
                                  className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === rawActiveTasks.length - 1}
                                  onClick={() => moveActiveTaskStep(task.id, 1)}
                                  aria-label="Move task down"
                                  className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTask(task);
                                setIsAddModalOpen(true);
                              }}
                              aria-label={`Edit ${task.title}`}
                              className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(task)}
                              aria-label={`Delete ${task.title}`}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className={isFilteredOrSorted ? 'pl-7' : 'pl-11'}>
                        {renderSubtaskDrawer(task)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasMoreActive && (
                <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllActive((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer tabular-nums"
                  >
                    {showAllActive ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Show top 5 active tasks</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Show all active tasks ({activeTasks.length} total)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Active Kanban Board View */
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ACTIVE_COLUMNS.map((col) => {
                  const colTasks = visibleActiveTasks.filter((t) => t.status === col.id);
                  const isOver = dragOverColumn === col.id;
                  return (
                    <div
                      key={col.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverColumn(col.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverColumn === col.id) setDragOverColumn(null);
                      }}
                      onDrop={(e) => handleDropOnColumn(e, col.id)}
                      className={`flex flex-col rounded-xl border p-3 min-h-[260px] transition-colors ${
                        isOver
                          ? 'border-blue-400 dark:border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60'
                      }`}
                    >
                      <div className="flex items-center justify-between px-1 pb-3">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {col.label}
                          </h3>
                          <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                            {colTasks.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openAddModal(col.id)}
                          aria-label={`Add task to ${col.label}`}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-2.5 flex-1">
                        {colTasks.length === 0 ? (
                          <div className="h-24 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                            Drop task here
                          </div>
                        ) : (
                          colTasks.map((task) => {
                            const isDragTarget =
                              dragOverTaskId === task.id && draggedTaskId !== task.id;
                            const overdue = isOverdue(extractDateIso(task.dueDate), todayIso);
                            return (
                              <div
                                key={task.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, task.id)}
                                onDragEnd={handleDragEnd}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  setDragOverTaskId(task.id);
                                }}
                                onDrop={(e) => handleDropOnTask(e, task.id, col.id)}
                                className={`group rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-grab active:cursor-grabbing ${
                                  draggedTaskId === task.id ? 'opacity-50' : ''
                                } ${isDragTarget ? 'ring-2 ring-blue-500/40' : ''}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium border whitespace-nowrap ${PRIORITY_STYLES[task.priority]}`}
                                    >
                                      {task.priority}
                                    </span>
                                    {task.estimatedTime && (
                                      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                        <Clock className="w-3 h-3" aria-hidden="true" />
                                        {task.estimatedTime}
                                      </span>
                                    )}
                                    {renderSubtaskToggle(task)}
                                  </div>
                                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleDone(task)}
                                      aria-label={`Mark "${task.title}" complete`}
                                      title="Mark complete"
                                      className="p-1 rounded text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingTask(task);
                                        setIsAddModalOpen(true);
                                      }}
                                      aria-label={`Edit ${task.title}`}
                                      className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(task)}
                                      aria-label={`Delete ${task.title}`}
                                      className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>

                                <p className="mt-2 text-sm font-medium leading-snug text-slate-900 dark:text-slate-100">
                                  {task.title}
                                </p>

                                {task.notes && (
                                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                                    {task.notes}
                                  </p>
                                )}

                                {renderSubtaskDrawer(task)}

                                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[11px] font-mono tabular-nums ${
                                      overdue
                                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {task.dueDate || 'No date'}
                                  </span>

                                  <select
                                    aria-label={`Move ${task.title} to column`}
                                    value={task.status}
                                    onChange={(e) =>
                                      handleStatusChange(task.id, e.target.value as TaskStatus)
                                    }
                                    className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    {TASK_STATUS_COLUMNS.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {draggedTaskId && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverColumn('done');
                  }}
                  onDragLeave={() => {
                    if (dragOverColumn === 'done') setDragOverColumn(null);
                  }}
                  onDrop={(e) => handleDropOnColumn(e, 'done')}
                  className={`rounded-lg border border-dashed py-3 text-center text-xs font-medium transition-colors ${
                    dragOverColumn === 'done'
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Drop task here to mark Completed
                </div>
              )}

              {hasMoreActive && (
                <div className="flex items-center justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAllActive((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer tabular-nums"
                  >
                    {showAllActive ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Show top 5 active tasks</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Show all active tasks ({activeTasks.length} total)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Completed Tasks Archive */}
          {completedTasks.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 rounded-b-xl">
              <button
                type="button"
                aria-expanded={isCompletedOpen}
                onClick={() => setIsCompletedOpen((prev) => !prev)}
                className="w-full flex items-center justify-between px-5 py-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer rounded-b-xl"
              >
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Completed Tasks ({completedTasks.length})</span>
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <span>{isCompletedOpen ? 'Hide' : 'Show'}</span>
                  {isCompletedOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {isCompletedOpen && (
                <div className="border-t border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-200/60 dark:divide-slate-800/60">
                  {completedTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3 hover:bg-slate-100/50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleToggleDone(task)}
                          aria-label={`Reopen "${task.title}"`}
                          title="Reopen task"
                          className="mt-0.5 w-4.5 h-4.5 rounded border border-emerald-600 bg-emerald-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium line-through text-slate-400 dark:text-slate-500 leading-snug">
                            {task.title}
                          </p>
                          {task.notes && (
                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 line-clamp-1">
                              {task.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pl-7 sm:pl-0 shrink-0">
                        {task.dueDate && (
                          <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                            {task.dueDate}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleDone(task)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reopen</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(task)}
                          aria-label={`Delete ${task.title}`}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {isAddModalOpen && (
        <TaskFormModal
          initialTask={editingTask}
          defaultStatus={defaultModalStatus}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingTask(null);
          }}
          onSave={handleSaveTask}
        />
      )}
    </section>
  );
}
