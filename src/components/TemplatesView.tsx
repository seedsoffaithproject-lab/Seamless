import { useState } from 'react';
import {
  LayoutTemplate,
  ListChecks,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { BUILTIN_TEMPLATES, CATEGORY_META } from '../constants/categories';
import type { ProjectTemplate } from '../types/project';
import { CategoryIcon } from './CategoryIcon';

interface TemplatesViewProps {
  customTemplates: ProjectTemplate[];
  onUseTemplate: (template: ProjectTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
}

export function TemplatesView({
  customTemplates,
  onUseTemplate,
  onDeleteTemplate,
}: TemplatesViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const renderCard = (tpl: ProjectTemplate, canDelete: boolean) => {
    const meta = CATEGORY_META[tpl.category];
    const isConfirming = confirmDeleteId === tpl.id;
    return (
      <article
        key={tpl.id}
        className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${meta.bgTint} ${meta.textAccent} ${meta.borderAccent}`}
            >
              <CategoryIcon category={tpl.category} className="w-3.5 h-3.5" />
              <span>{meta.label}</span>
            </span>
            {tpl.isBuiltIn ? (
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Starter
              </span>
            ) : canDelete && !isConfirming ? (
              <button
                type="button"
                aria-label={`Delete template ${tpl.name}`}
                onClick={() => setConfirmDeleteId(tpl.id)}
                className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : canDelete && isConfirming ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteTemplate(tpl.id);
                    setConfirmDeleteId(null);
                  }}
                  className="px-2 py-0.5 rounded text-[11px] font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-1.5 py-0.5 rounded text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : null}
          </div>

          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {tpl.name}
          </h3>
          {tpl.description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              {tpl.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ListChecks className="w-3.5 h-3.5" />
              <span>
                {tpl.tasks.length} {tpl.tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </span>
            {tpl.budgetEnabled && (
              <span className="inline-flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5" />
                <span>
                  {tpl.budgetItems.length} budget{' '}
                  {tpl.budgetItems.length === 1 ? 'item' : 'items'}
                </span>
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onUseTemplate(tpl)}
          className="mt-5 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Project from Template</span>
        </button>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Templates
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Start recurring workflows in one click. Dates and actual spend start fresh every time.
        </p>
      </div>

      {/* Custom Saved Templates */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <LayoutTemplate className="w-4 h-4 text-slate-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Your Saved Templates ({customTemplates.length})
          </h2>
        </div>

        {customTemplates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No saved templates yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Open any project card menu (&hellip;) or project header and click &ldquo;Save as Template&rdquo; to reuse its structure anytime.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {customTemplates.map((tpl) => renderCard(tpl, true))}
          </div>
        )}
      </section>

      {/* Built-in Starter Templates */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Starter Blueprints
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {BUILTIN_TEMPLATES.map((tpl) => renderCard(tpl, false))}
        </div>
      </section>
    </div>
  );
}
