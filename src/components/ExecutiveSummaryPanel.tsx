import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Folder,
  Package,
  Wallet,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatCurrency,
  getBudgetSummary,
  getProjectProgress,
  getProjectTargetDate,
} from '../constants/categories';
import type { Project, ProjectFolder } from '../types/project';
import { extractDateIso, isOverdue } from '../utils/dateAndExport';
import { getFolderPathLabel } from '../utils/folderTree';
import { CategoryIcon } from './CategoryIcon';

interface ExecutiveSummaryPanelProps {
  projects: Project[];
  folders: ProjectFolder[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenProject: (projectId: string) => void;
}

export function ExecutiveSummaryPanel({
  projects,
  folders,
  isOpen,
  onToggleOpen,
  onOpenProject,
}: ExecutiveSummaryPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'Completed'>('all');

  const stats = useMemo(() => {
    let totalTasks = 0;
    let doneTasks = 0;
    let overdueTasks = 0;
    let activeProjects = 0;
    let completedProjects = 0;
    let budgetSpent = 0;
    let budgetCap = 0;
    let hasBudget = false;
    let suppliesHave = 0;
    let suppliesTotal = 0;
    let hasSupplies = false;

    for (const p of projects) {
      if (p.status === 'Completed') {
        completedProjects += 1;
      } else {
        activeProjects += 1;
      }
      for (const t of p.tasks || []) {
        totalTasks += 1;
        if (t.status === 'done') {
          doneTasks += 1;
        } else if (isOverdue(extractDateIso(t.dueDate))) {
          overdueTasks += 1;
        }
      }
      if (p.budget?.enabled) {
        hasBudget = true;
        const bs = getBudgetSummary(p.budget);
        budgetSpent += bs.totalSpent;
        budgetCap += bs.totalBudget;
      }
      if (p.supplies?.enabled) {
        hasSupplies = true;
        const items = p.supplies.items || [];
        suppliesTotal += items.length;
        suppliesHave += items.filter((i) => i.status === 'have').length;
      }
    }

    const completionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    return {
      totalTasks,
      doneTasks,
      overdueTasks,
      activeProjects,
      completedProjects,
      completionPct,
      hasBudget,
      budgetSpent,
      budgetCap,
      hasSupplies,
      suppliesHave,
      suppliesTotal,
    };
  }, [projects]);

  const listedProjects = useMemo(() => {
    const filtered = projects.filter((p) => {
      if (statusFilter === 'active') return p.status !== 'Completed';
      if (statusFilter === 'Completed') return p.status === 'Completed';
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (a.status === 'Completed' && b.status !== 'Completed') return 1;
      if (a.status !== 'Completed' && b.status === 'Completed') return -1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [projects, statusFilter]);

  return (
    <section
      aria-label="Executive Summary"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Collapsible Toggle Header */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-controls="executive-summary-body"
        className="w-full flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span className="p-1.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shrink-0">
            <BarChart3 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Executive Summary
              </h2>
              <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {projects.length} {projects.length === 1 ? 'project' : 'projects'} · {stats.completionPct}% done
              </span>
              {stats.overdueTasks > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/70">
                  <AlertCircle className="w-3 h-3" />
                  {stats.overdueTasks} overdue
                </span>
              )}
            </div>
            {!isOpen && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click to expand portfolio snapshot and direct links to every project.
              </p>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0">
          <span>{isOpen ? 'Collapse' : 'Expand'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      {/* Smooth Collapsible Content */}
      <div
        id="executive-summary-body"
        aria-hidden={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-4 sm:px-5 pb-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            {/* KPI Snapshot Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active / Done</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {stats.activeProjects} <span className="text-xs font-normal text-slate-400">/ {stats.completedProjects}</span>
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tasks Completed</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {stats.completionPct}%{' '}
                  <span className="text-xs font-normal text-slate-400">
                    ({stats.doneTasks}/{stats.totalTasks})
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Overdue Tasks</p>
                <p
                  className={`text-lg font-semibold font-mono tabular-nums mt-0.5 ${
                    stats.overdueTasks > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {stats.overdueTasks}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                  {stats.hasBudget ? (
                    <>
                      <Wallet className="w-3 h-3" /> Budget Tracked
                    </>
                  ) : stats.hasSupplies ? (
                    <>
                      <Package className="w-3 h-3" /> Supplies Ready
                    </>
                  ) : (
                    'Folders'
                  )}
                </p>
                <p className="text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {stats.hasBudget
                    ? stats.budgetCap > 0
                      ? `${formatCurrency(stats.budgetSpent)} / ${formatCurrency(stats.budgetCap)}`
                      : formatCurrency(stats.budgetSpent)
                    : stats.hasSupplies
                      ? `${stats.suppliesHave}/${stats.suppliesTotal}`
                      : folders.length}
                </p>
              </div>
            </div>

            {/* Direct Project Directory Links */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Direct Project Links
                </h3>
                <div className="inline-flex items-center gap-1">
                  {(
                    [
                      { id: 'all', label: `All (${projects.length})` },
                      { id: 'active', label: `Active (${stats.activeProjects})` },
                      { id: 'Completed', label: `Done (${stats.completedProjects})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => setStatusFilter(opt.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                        statusFilter === opt.id
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {listedProjects.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                  No projects match this summary filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {listedProjects.map((project) => {
                    const meta = CATEGORY_META[project.category];
                    const prog = getProjectProgress(project);
                    const pathLabel = getFolderPathLabel(folders, project.folderId);
                    const target = getProjectTargetDate(project);
                    return (
                      <button
                        key={project.id}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => onOpenProject(project.id)}
                        className="group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className={`p-1.5 rounded-md shrink-0 mt-0.5 ${meta.bgTint} ${meta.textAccent}`}>
                            <CategoryIcon category={project.category} className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {project.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                              <span>{project.status}</span>
                              <span>·</span>
                              <span className="font-mono">{prog.percent}%</span>
                              {target !== 'TBD' && (
                                <>
                                  <span>·</span>
                                  <span className="font-mono truncate max-w-[90px]">{target}</span>
                                </>
                              )}
                            </div>
                            {pathLabel && (
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 inline-flex items-center gap-1 mt-0.5 max-w-full truncate">
                                <Folder className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{pathLabel}</span>
                              </p>
                            )}
                          </div>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Collapse Action */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex justify-end">
              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={onToggleOpen}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Collapse Executive Summary</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
