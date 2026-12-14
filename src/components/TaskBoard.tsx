import { useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Columns3,
  GripVertical,
  List,
  Pencil,
  Plus,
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

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  High: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
};

export function TaskBoard({ category, tasks, onChangeTasks }: TaskBoardProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [defaultModalStatus, setDefaultModalStatus] = useState<TaskStatus>('todo');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);

  const meta = CATEGORY_META[category];
  const completedCount = tasks.filter((t) => t.status === 'done').length;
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
      };
      onChangeTasks([...tasks, created]);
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

  const moveTaskStep = (taskId: string, direction: -1 | 1) => {
    const idx = tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= tasks.length) return;
    const copy = [...tasks];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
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
    copy.push({ ...moved, status: columnStatus });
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
              {completedCount} of {tasks.length} completed ({percent}%)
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
      ) : viewMode === 'list' ? (
        /* List View */
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {tasks.map((task, idx) => {
            const isDone = task.status === 'done';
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
                    aria-label={isDone ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                    className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 hover:border-slate-500 dark:hover:border-slate-400'
                    }`}
                  >
                    {isDone && <Check className="w-3 h-3" strokeWidth={2.5} />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium leading-snug ${
                        isDone
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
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
                      onClick={() => moveTaskStep(task.id, -1)}
                      aria-label="Move task up"
                      className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tasks.length - 1}
                      onClick={() => moveTaskStep(task.id, 1)}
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
      ) : (
        /* Kanban Board View */
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {TASK_STATUS_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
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
                className={`flex flex-col rounded-xl border p-3 min-h-[280px] transition-colors ${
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

                          <p
                            className={`mt-2 text-sm font-medium leading-snug ${
                              task.status === 'done'
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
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
