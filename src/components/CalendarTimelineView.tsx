import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Plus,
} from 'lucide-react';
import { CATEGORY_META } from '../constants/categories';
import {
  exportProjectsToIcs,
  extractDateIso,
  formatShortDate,
  getProjectTargetDateIso,
  isOverdue,
  toLocalDateIso,
} from '../utils/dateAndExport';
import type { Project, ProjectCategory, TaskPriority } from '../types/project';
import { CategoryIcon } from './CategoryIcon';

interface CalendarTimelineViewProps {
  projects: Project[];
  onOpenProject: (projectId: string) => void;
  onToggleTaskDone: (projectId: string, taskId: string) => void;
  onQuickAddTask?: (projectId: string, title: string, priority: TaskPriority, dueDate: string) => void;
}

interface CalendarEntry {
  id: string;
  kind: 'milestone' | 'task';
  dateIso: string;
  title: string;
  projectId: string;
  projectTitle: string;
  category: ProjectCategory;
  priority?: string;
  overdue: boolean;
  completed?: boolean;
  taskId?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export function CalendarTimelineView({
  projects,
  onOpenProject,
  onToggleTaskDone,
  onQuickAddTask,
}: CalendarTimelineViewProps) {
  const todayIso = toLocalDateIso();
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayIso, setSelectedDayIso] = useState<string>(todayIso);
  const [includeTasks, setIncludeTasks] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('Medium');
  const [quickProjectId, setQuickProjectId] = useState<string>(
    () => projects.find((p) => p.status !== 'Completed')?.id || projects[0]?.id || '',
  );

  const entries = useMemo(() => {
    const list: CalendarEntry[] = [];
    for (const p of projects) {
      if (!showCompleted && p.status === 'Completed') continue;
      const targetIso = getProjectTargetDateIso(p);
      if (targetIso) {
        list.push({
          id: `ms-${p.id}`,
          kind: 'milestone',
          dateIso: targetIso,
          title: p.title,
          projectId: p.id,
          projectTitle: p.title,
          category: p.category,
          completed: p.status === 'Completed',
          overdue: p.status !== 'Completed' && isOverdue(targetIso, todayIso),
        });
      }
      if (includeTasks) {
        for (const t of p.tasks) {
          if (!showCompleted && t.status === 'done') continue;
          const tIso = extractDateIso(t.dueDate);
          if (tIso) {
            list.push({
              id: `tk-${t.id}`,
              kind: 'task',
              dateIso: tIso,
              title: t.title,
              projectId: p.id,
              projectTitle: p.title,
              category: p.category,
              priority: t.priority,
              completed: t.status === 'done',
              overdue: t.status !== 'done' && isOverdue(tIso, todayIso),
              taskId: t.id,
            });
          }
        }
      }
    }
    return list.sort((a, b) => {
      if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
      if (a.kind !== b.kind) return a.kind === 'milestone' ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
  }, [projects, includeTasks, showCompleted, todayIso]);

  const handleQuickAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onQuickAddTask) return;
    const trimmed = quickTitle.trim();
    const targetPid =
      projects.some((p) => p.id === quickProjectId)
        ? quickProjectId
        : projects.find((p) => p.status !== 'Completed')?.id || projects[0]?.id || '';
    if (!trimmed || !targetPid) return;
    onQuickAddTask(targetPid, trimmed, quickPriority, selectedDayIso);
    setQuickTitle('');
  };

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const e of entries) {
      const existing = map.get(e.dateIso);
      if (existing) existing.push(e);
      else map.set(e.dateIso, [e]);
    }
    return map;
  }, [entries]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ dateIso: string; day: number; inMonth: boolean }> = [];
    // Leading days from previous month
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDayWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({ dateIso: toLocalDateIso(d), day: d.getDate(), inMonth: false });
    }
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ dateIso: toLocalDateIso(d), day, inMonth: true });
    }
    // Trailing days to complete grid rows
    const remainder = cells.length % 7;
    if (remainder > 0) {
      const needed = 7 - remainder;
      for (let i = 1; i <= needed; i++) {
        const d = new Date(year, month + 1, i);
        cells.push({ dateIso: toLocalDateIso(d), day: d.getDate(), inMonth: false });
      }
    }
    return cells;
  }, [viewMonth]);

  const monthLabel = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedDayEntries = entriesByDate.get(selectedDayIso) ?? [];

  const handleExportAllIcs = () => {
    const count = exportProjectsToIcs(projects, 'seamless-all-projects');
    setExportNote(
      count > 0
        ? `Exported ${count} dated ${count === 1 ? 'item' : 'items'} to .ics calendar file.`
        : 'No active dated milestones or tasks found to export.',
    );
    setTimeout(() => setExportNote(null), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Calendar &amp; Timeline
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {entries.length} scheduled active {entries.length === 1 ? 'item' : 'items'} across your projects
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeTasks}
              onChange={(e) => setIncludeTasks(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Show task due dates</span>
          </label>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Show completed</span>
          </label>

          <button
            type="button"
            onClick={handleExportAllIcs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .ics</span>
          </button>
        </div>
      </div>

      {exportNote && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          {exportNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Month Grid */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDayIso(todayIso);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                }
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                }
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
            {calendarCells.map((cell) => {
              const dayItems = entriesByDate.get(cell.dateIso) ?? [];
              const isToday = cell.dateIso === todayIso;
              const isSelected = cell.dateIso === selectedDayIso;
              const hasOverdue = dayItems.some((item) => item.overdue);
              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDayIso(cell.dateIso)}
                  className={`min-h-[84px] sm:min-h-[96px] p-1.5 text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    !cell.inMonth
                      ? 'bg-slate-50/60 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  } ${
                    isSelected
                      ? 'ring-2 ring-inset ring-slate-900/70 dark:ring-slate-100/70 bg-blue-50/30 dark:bg-blue-950/20'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono tabular-nums ${
                        isToday
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                          : hasOverdue
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : ''
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        {dayItems.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 overflow-hidden">
                    {dayItems.slice(0, 2).map((item) => {
                      const meta = CATEGORY_META[item.category];
                      return (
                        <div
                          key={item.id}
                          className={`truncate rounded px-1 py-0.5 text-[10px] font-medium border ${
                            item.overdue
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                              : item.kind === 'milestone'
                                ? `${meta.bgTint} ${meta.textAccent} ${meta.borderAccent}`
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {item.kind === 'milestone' ? '★ ' : ''}
                          {item.title}
                        </div>
                      );
                    })}
                    {dayItems.length > 2 && (
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 px-1 font-mono">
                        +{dayItems.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day + Chronological Upcoming Agenda */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {formatShortDate(selectedDayIso)}
                  {selectedDayIso === todayIso ? ' (Today)' : ''}
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {selectedDayEntries.length}
              </span>
            </div>

            {selectedDayEntries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                Nothing scheduled on this day.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayEntries.map((item) => {
                  const meta = CATEGORY_META[item.category];
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {item.kind === 'task' && item.taskId ? (
                          <button
                            type="button"
                            onClick={() => onToggleTaskDone(item.projectId, item.taskId!)}
                            aria-label={item.completed ? `Reopen "${item.title}"` : `Complete "${item.title}"`}
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                              item.completed
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                            }`}
                          >
                            {item.completed && <Check className="w-3 h-3" />}
                          </button>
                        ) : (
                          <Flag className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${meta.textAccent}`} />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-medium leading-snug ${
                              item.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {item.kind === 'milestone' ? `${item.category} target` : item.projectTitle}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProject(item.projectId)}
                        aria-label={`Open ${item.projectTitle}`}
                        className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer shrink-0"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {onQuickAddTask && projects.length > 0 && (
              <form
                onSubmit={handleQuickAddSubmit}
                className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Quick-add task on {formatShortDate(selectedDayIso)}
                </p>
                <input
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Task title..."
                  aria-label="New task title for selected date"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Target project"
                    value={projects.some((p) => p.id === quickProjectId) ? quickProjectId : projects[0]?.id || ''}
                    onChange={(e) => setQuickProjectId(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] text-slate-800 dark:text-slate-200"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Task priority"
                    value={quickPriority}
                    onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] text-slate-800 dark:text-slate-200"
                  >
                    {PRIORITIES.map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!quickTitle.trim()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Upcoming Agenda
            </h3>
            {entries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                Add target dates to projects or due dates to tasks to populate your timeline.
              </p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
                {entries.slice(0, 14).map((item) => {
                  const meta = CATEGORY_META[item.category];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenProject(item.projectId)}
                      className="w-full text-left flex items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-slate-800/80 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`p-1 rounded ${meta.bgTint} ${meta.textAccent} shrink-0`}>
                          <CategoryIcon category={item.category} className="w-3 h-3" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.kind === 'milestone' ? `${item.category} milestone` : item.projectTitle}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          item.overdue
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {formatShortDate(item.dateIso)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
