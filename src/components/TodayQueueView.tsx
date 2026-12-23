import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
} from 'lucide-react';
import { CATEGORY_META } from '../constants/categories';
import {
  PRIORITY_RANK,
  addDaysIso,
  extractDateIso,
  formatRelativeDue,
  isDueToday,
  isDueWithinDays,
  isOverdue,
  toLocalDateIso,
} from '../utils/dateAndExport';
import type { Project, ProjectTask, TaskPriority } from '../types/project';
import { CategoryIcon } from './CategoryIcon';

interface TodayQueueViewProps {
  projects: Project[];
  onOpenProject: (projectId: string) => void;
  onToggleTaskDone: (projectId: string, taskId: string) => void;
  onRescheduleTask: (projectId: string, taskId: string, newDueDate: string) => void;
  onOpenQuickCapture: () => void;
}

interface QueuedTask {
  project: Project;
  task: ProjectTask;
  dateIso: string | null;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  High: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
};

export function TodayQueueView({
  projects,
  onOpenProject,
  onToggleTaskDone,
  onRescheduleTask,
  onOpenQuickCapture,
}: TodayQueueViewProps) {
  const todayIso = toLocalDateIso();
  const tomorrowIso = addDaysIso(todayIso, 1);
  const nextWeekIso = addDaysIso(todayIso, 7);

  const buckets = useMemo(() => {
    const overdue: QueuedTask[] = [];
    const today: QueuedTask[] = [];
    const upcoming: QueuedTask[] = [];
    const unscheduledHigh: QueuedTask[] = [];

    for (const project of projects) {
      if (project.status === 'Completed') continue;
      for (const task of project.tasks) {
        if (task.status === 'done') continue;
        const dateIso = extractDateIso(task.dueDate);
        const item: QueuedTask = { project, task, dateIso };

        if (isOverdue(dateIso, todayIso)) {
          overdue.push(item);
        } else if (isDueToday(dateIso, todayIso)) {
          today.push(item);
        } else if (isDueWithinDays(dateIso, 7, todayIso)) {
          upcoming.push(item);
        } else if (!dateIso && (task.priority === 'High' || task.priority === 'Urgent')) {
          unscheduledHigh.push(item);
        }
      }
    }

    const byDateThenPriority = (a: QueuedTask, b: QueuedTask) => {
      const da = a.dateIso || '9999-12-31';
      const db = b.dateIso || '9999-12-31';
      if (da !== db) return da.localeCompare(db);
      return PRIORITY_RANK[b.task.priority] - PRIORITY_RANK[a.task.priority];
    };

    overdue.sort(byDateThenPriority);
    today.sort((a, b) => PRIORITY_RANK[b.task.priority] - PRIORITY_RANK[a.task.priority]);
    upcoming.sort(byDateThenPriority);
    unscheduledHigh.sort((a, b) => PRIORITY_RANK[b.task.priority] - PRIORITY_RANK[a.task.priority]);

    return { overdue, today, upcoming, unscheduledHigh };
  }, [projects, todayIso]);

  const totalActionable =
    buckets.overdue.length +
    buckets.today.length +
    buckets.upcoming.length +
    buckets.unscheduledHigh.length;

  const renderSection = (
    title: string,
    items: QueuedTask[],
    accentClass: string,
    icon: React.ReactNode,
    isOverdueBucket = false,
  ) => {
    if (items.length === 0) return null;
    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/30">
          <div className={`inline-flex items-center gap-2 text-xs font-semibold ${accentClass}`}>
            {icon}
            <span>{title}</span>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {items.length}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {items.map(({ project, task, dateIso }) => {
            const meta = CATEGORY_META[project.category];
            return (
              <div
                key={`${project.id}-${task.id}`}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggleTaskDone(project.id, task.id)}
                    aria-label={`Complete "${task.title}"`}
                    className="mt-0.5 w-4.5 h-4.5 rounded border border-slate-300 dark:border-slate-600 hover:border-emerald-500 dark:hover:border-emerald-400 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id)}
                        className={`inline-flex items-center gap-1 hover:underline cursor-pointer ${meta.textAccent}`}
                      >
                        <CategoryIcon category={project.category} className="w-3 h-3" />
                        <span className="truncate max-w-[200px]">{project.title}</span>
                      </button>
                      {task.estimatedTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3 h-3" />
                            {task.estimatedTime}
                          </span>
                        </>
                      )}
                      {task.subtasks && task.subtasks.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length} subtasks
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-7 md:pl-0 shrink-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${PRIORITY_STYLES[task.priority]}`}
                  >
                    {task.priority}
                  </span>

                  <span
                    className={`text-xs font-mono tabular-nums min-w-[68px] text-right ${
                      isOverdueBucket
                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {dateIso ? formatRelativeDue(dateIso, todayIso) : 'Unscheduled'}
                  </span>

                  <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-0.5">
                    {dateIso !== todayIso && (
                      <button
                        type="button"
                        onClick={() => onRescheduleTask(project.id, task.id, todayIso)}
                        className="px-1.5 py-0.5 rounded text-[11px] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                        title="Reschedule to Today"
                      >
                        Today
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRescheduleTask(project.id, task.id, tomorrowIso)}
                      className="px-1.5 py-0.5 rounded text-[11px] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Reschedule to Tomorrow"
                    >
                      +1d
                    </button>
                    <button
                      type="button"
                      onClick={() => onRescheduleTask(project.id, task.id, nextWeekIso)}
                      className="px-1.5 py-0.5 rounded text-[11px] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Reschedule +7 days"
                    >
                      +7d
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    aria-label={`Open ${project.title}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Today &amp; Due Soon
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {buckets.overdue.length} overdue · {buckets.today.length} due today ·{' '}
            {buckets.upcoming.length} next 7 days
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenQuickCapture}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Quick Capture Task</span>
        </button>
      </div>

      {totalActionable === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-12 text-center max-w-lg mx-auto">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Nothing urgent due right now
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            No overdue, due-today, or high-priority unscheduled tasks across your active projects.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {renderSection(
            'Overdue',
            buckets.overdue,
            'text-rose-600 dark:text-rose-400',
            <AlertCircle className="w-4 h-4" />,
            true,
          )}
          {renderSection(
            'Due Today',
            buckets.today,
            'text-blue-600 dark:text-blue-400',
            <CalendarClock className="w-4 h-4" />,
          )}
          {renderSection(
            'Coming Up (Next 7 Days)',
            buckets.upcoming,
            'text-slate-700 dark:text-slate-200',
            <Clock className="w-4 h-4" />,
          )}
          {renderSection(
            'High / Urgent Without a Date',
            buckets.unscheduledHigh,
            'text-amber-600 dark:text-amber-400',
            <Flame className="w-4 h-4" />,
          )}
        </div>
      )}
    </div>
  );
}
