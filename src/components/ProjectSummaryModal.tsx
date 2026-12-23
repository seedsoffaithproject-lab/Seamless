import { useState } from 'react';
import { Check, Copy, ExternalLink, Printer, X } from 'lucide-react';
import {
  formatCurrency,
  getBudgetSummary,
  getProjectProgress,
  getProjectTargetDate,
} from '../constants/categories';
import { formatProjectMarkdownSummary, sanitizeExternalUrl } from '../utils/dateAndExport';
import type { Project } from '../types/project';

interface ProjectSummaryModalProps {
  project: Project;
  onClose: () => void;
}

export function ProjectSummaryModal({ project, onClose }: ProjectSummaryModalProps) {
  const [copied, setCopied] = useState(false);

  const progress = getProjectProgress(project);
  const targetDate = getProjectTargetDate(project);
  const activeTasks = project.tasks.filter((t) => t.status !== 'done');
  const completedTasks = project.tasks.filter((t) => t.status === 'done');
  const budgetSummary = project.budget.enabled ? getBudgetSummary(project.budget) : null;

  const presetEntries = Object.entries(
    project.presetDetails as unknown as Record<string, string>,
  ).filter(([, v]) => v && String(v).trim() !== '');

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(formatProjectMarkdownSummary(project));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure gracefully
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
    >
      <div className="print-summary-sheet w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-auto max-h-[88vh] flex flex-col">
        {/* Toolbar (hidden in print) */}
        <div className="print-hide px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="summary-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Shareable Project Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Print to PDF or copy a clean Markdown brief for stakeholders.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied Markdown</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Markdown</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close summary"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {project.category} · {project.status}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              {project.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-mono tabular-nums">
              Target: {targetDate} · Progress: {progress.completed}/{progress.total} tasks ({progress.percent}%)
            </p>
          </div>

          {presetEntries.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Key Details
              </h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {presetEntries.map(([key, value]) => (
                  <div key={key} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3">
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                    </dt>
                    <dd className="text-xs text-slate-900 dark:text-slate-100 mt-1 whitespace-pre-wrap">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {budgetSummary && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Budget Overview
              </h3>
              <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mb-2">
                Budget: {formatCurrency(budgetSummary.totalBudget)} · Estimated: {formatCurrency(budgetSummary.totalEstimated)} · Spent: {formatCurrency(budgetSummary.totalSpent)} · Remaining: {formatCurrency(budgetSummary.remaining)}
              </p>
              {project.budget.items.length > 0 && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-1.5 pr-3">Item</th>
                      <th className="py-1.5 px-3">Category</th>
                      <th className="py-1.5 px-3 text-right">Est.</th>
                      <th className="py-1.5 px-3 text-right">Actual</th>
                      <th className="py-1.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {project.budget.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-1.5 pr-3 font-medium">{item.name}</td>
                        <td className="py-1.5 px-3 text-slate-500">{item.category}</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(item.estimatedCost)}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(item.actualCost)}
                        </td>
                        <td className="py-1.5 pl-3 text-right">
                          {item.paid ? 'Paid' : 'Unpaid'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Active Tasks ({activeTasks.length})
            </h3>
            {activeTasks.length === 0 ? (
              <p className="text-xs text-slate-500">All tasks completed.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {activeTasks.map((t) => (
                  <li key={t.id} className="border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        ☐ {t.title}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 shrink-0">
                        {t.priority}
                        {t.dueDate ? ` · ${t.dueDate}` : ''}
                      </span>
                    </div>
                    {t.subtasks && t.subtasks.length > 0 && (
                      <ul className="mt-1 pl-4 space-y-0.5 text-slate-500 dark:text-slate-400">
                        {t.subtasks.map((s) => (
                          <li key={s.id}>
                            {s.done ? '☑' : '☐'} {s.title}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {completedTasks.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Completed Tasks ({completedTasks.length})
              </h3>
              <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                {completedTasks.map((t) => (
                  <li key={t.id} className="line-through">
                    ☑ {t.title}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {project.notesContent?.trim() && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Notes
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {project.notesContent}
              </p>
            </div>
          )}

          {project.links && project.links.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Reference Links
              </h3>
              <ul className="space-y-1 text-xs">
                {project.links.map((link) => {
                  const href = sanitizeExternalUrl(link.url);
                  return (
                    <li key={link.id} className="flex items-center gap-2">
                      <span className="text-slate-400">[{link.tag}]</span>
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <span>{link.label}</span>
                          <ExternalLink className="w-3 h-3 print-hide" />
                        </a>
                      ) : (
                        <span>{link.label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
