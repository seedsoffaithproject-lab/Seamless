import { useState, type DragEvent } from 'react';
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
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { CATEGORY_META, TASK_STATUS_COLUMNS } from '../constants/categories';
import type { ProjectCategory, ProjectTask, TaskPriority, TaskStatus } from '../types/project';
import { TaskFormModal } from './TaskFormModal';

interface TaskBoardProps {
  category: ProjectCategory;
  tasks: ProjectTask[];
  onChangeTasks: (nextTasks: ProjectTask[]) => void;
}

type ViewMode = 'list' | 'kanban';

const ACTIVE_TASK_LIMIT = 5;

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  High: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
};

const ACTIVE_COLUMNS = TASK_STATUS_COLUMNS.filter((c) => c.id !== 'done');

export function TaskBoard({ category, tasks, onChangeTasks }: TaskBoardProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [showAllActive, setShowAllActive] = useState(false);
  const [isCompletedOpen, setIsCompletedOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [defaultModalStatus, setDefaultModalStatus] = useState<TaskStatus>('todo');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);

  const meta = CATEGORY_META[category];

  const activeTasks = tasks.filter((t) => t.status !== 'done');
  const completedTasks = tasks.filter((t) => t.status === 'done');
  const visibleActiveTasks = showAllActive
    ? activeTasks
    : activeTasks.slice(0, ACTIVE_TASK_LIMIT);
  const hasMoreActive = activeTasks.length > ACTIVE_TASK_LIMIT;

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
      // Prepend newest task so it appears right at the top of the 5-task focused view
      onChangeTasks([created, ...tasks]);
    }
    setIsAddModalOpen(false);
    setEditingTask(null);
  };

  const handleDeleteTask = (taskId: string) => {
    onChangeTasks(tasks.filter((t) => t.id !== taskId));
  };

  const handleStatusChange = (taskId: string, status: TaskStatus) => {
    onChangeTasks(tasks.map((t) => (t.id === taskId ? { ...t, status } : t)));
  };

  const handleToggleDone = (task: ProjectTask) => {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    handleStatusChange(task.id, nextStatus);
  };

  const moveActiveTaskStep = (taskId: string, direction: -1 | 1) => {
    const activeIdx = activeTasks.findIndex((t) => t.id === taskId);
    if (activeIdx === -1) return;
    const targetActiveIdx = activeIdx + direction;
    if (targetActiveIdx < 0 || targetActiveIdx >= activeTasks.length) return;

    const neighborTask = activeTasks[targetActiveIdx];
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
              {activeTasks.length} active · {completedCount} of {tasks.length} completed ({percent}%)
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
          {/* View Toggle */}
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
          {/* Active Tasks Area */}
          {activeTasks.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                All tasks are complete
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Add a new task or expand Completed Tasks below to review or reopen finished work.
              </p>
            </div>
          ) : viewMode === 'list' ? (
            /* List View (Top 5 active tasks by default) */
            <div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {visibleActiveTasks.map((task, idx) => {
                  const isDragTarget = dragOverTaskId === task.id && draggedTaskId !== task.id;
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
                      onDrop={(e) => handleDropOnTask(e, task.id)}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        draggedTaskId === task.id ? 'opacity-50' : ''
                      } ${isDragTarget ? 'border-t-2 border-t-blue-500' : ''}`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className="mt-1 text-slate-300 dark:text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>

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

                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 pl-10 sm:pl-0 shrink-0">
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

                        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 min-w-[84px]">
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
                            disabled={idx === activeTasks.length - 1}
                            onClick={() => moveActiveTaskStep(task.id, 1)}
                            aria-label="Move task down"
                            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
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
                            onClick={() => handleDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
            /* Active Kanban Board View (To Do & In Progress) */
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
                                  <div className="flex items-center gap-1.5">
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
                                      onClick={() => handleDeleteTask(task.id)}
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

                                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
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

              {/* Dropzone to mark dragged Kanban cards done */}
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
                          onClick={() => handleDeleteTask(task.id)}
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
