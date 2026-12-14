import { useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatCurrency,
  getBudgetSummary,
} from '../constants/categories';
import type { BudgetItem, Project, ProjectBudget } from '../types/project';

interface BudgetPanelProps {
  project: Project;
  onChangeBudget: (nextBudget: ProjectBudget) => void;
}

const EXPENSE_TAGS = [
  'Venue',
  'Catering',
  'AV & Tech',
  'Equipment',
  'Production',
  'Talent',
  'Software',
  'Marketing',
  'Print',
  'Travel',
  'Contingency',
  'General',
];

export function BudgetPanel({ project, onChangeBudget }: BudgetPanelProps) {
  const [isItemsExpanded, setIsItemsExpanded] = useState(true);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [budgetBanner, setBudgetBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Add / Edit line item form state
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('General');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [actualCost, setActualCost] = useState('');
  const [paid, setPaid] = useState(false);

  const meta = CATEGORY_META[project.category];
  const budget = project.budget;
  const summary = getBudgetSummary(budget);

  const barFillClass = summary.isOverBudget
    ? 'bg-rose-600 dark:bg-rose-500'
    : summary.isNearLimit
      ? 'bg-amber-500 dark:bg-amber-400'
      : meta.progressFill;

  const resetForm = () => {
    setItemName('');
    setItemCategory('General');
    setEstimatedCost('');
    setActualCost('');
    setPaid(false);
    setIsAddingItem(false);
    setEditingItemId(null);
  };

  const startEditItem = (item: BudgetItem) => {
    setIsAddingItem(false);
    setEditingItemId(item.id);
    setItemName(item.name);
    setItemCategory(item.category || 'General');
    setEstimatedCost(String(item.estimatedCost));
    setActualCost(String(item.actualCost));
    setPaid(item.paid);
  };

  const handleSaveItem = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = itemName.trim();
    if (!trimmed) return;

    const est = Math.max(0, Number(estimatedCost) || 0);
    const act = Math.max(0, Number(actualCost) || 0);

    if (editingItemId) {
      onChangeBudget({
        ...budget,
        items: budget.items.map((item) =>
          item.id === editingItemId
            ? {
                ...item,
                name: trimmed,
                category: itemCategory.trim() || 'General',
                estimatedCost: est,
                actualCost: act,
                paid,
              }
            : item,
        ),
      });
    } else {
      const created: BudgetItem = {
        id: `budget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        category: itemCategory.trim() || 'General',
        estimatedCost: est,
        actualCost: act,
        paid,
      };
      onChangeBudget({
        ...budget,
        items: [...budget.items, created],
      });
    }
    resetForm();
  };

  const handleTogglePaid = (itemId: string) => {
    onChangeBudget({
      ...budget,
      items: budget.items.map((item) =>
        item.id === itemId ? { ...item, paid: !item.paid } : item,
      ),
    });
  };

  const handleDeleteItem = (itemId: string) => {
    onChangeBudget({
      ...budget,
      items: budget.items.filter((item) => item.id !== itemId),
    });
    if (editingItemId === itemId) {
      resetForm();
    }
  };

  const handleAiEstimate = async () => {
    setIsEstimating(true);
    setBudgetBanner(null);

    try {
      const response = await fetch('/api/ai/estimate-budget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          category: project.category,
          presetDetails: project.presetDetails,
          tasks: project.tasks,
          currentBudget: budget,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to estimate budget line items.');
      }

      const rawItems = Array.isArray(data?.items) ? data.items : [];
      const suggestedItems: BudgetItem[] = rawItems.map(
        (
          it: { name?: string; category?: string; estimatedCost?: number },
          idx: number,
        ) => ({
          id: `budget-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          name: String(it.name || 'Estimated Expense').trim(),
          category: String(it.category || 'General').trim(),
          estimatedCost: Math.max(0, Number(it.estimatedCost) || 0),
          actualCost: 0,
          paid: false,
        }),
      );

      const suggestedCap = Number(data?.suggestedTotalBudget) || 0;
      const nextTotalBudget =
        budget.totalBudget > 0 ? budget.totalBudget : suggestedCap;

      onChangeBudget({
        ...budget,
        totalBudget: nextTotalBudget,
        items: [...budget.items, ...suggestedItems],
      });

      setIsItemsExpanded(true);
      setBudgetBanner({
        type: 'success',
        message: `Added ${suggestedItems.length} estimated expense line items${
          budget.totalBudget === 0 && suggestedCap > 0
            ? ` and set target budget to ${formatCurrency(suggestedCap)}`
            : ''
        }.`,
      });
    } catch (err: unknown) {
      setBudgetBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to estimate budget.',
      });
    } finally {
      setIsEstimating(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Budget Summary Bar */}
      <div className="p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`p-2 rounded-lg ${meta.bgTint} ${meta.textAccent}`}>
              <Wallet className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Budget Tracker
                </h2>
                {summary.isOverBudget && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                    Over Budget
                  </span>
                )}
                {summary.isNearLimit && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                    Approaching Limit
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {budget.items.length} line {budget.items.length === 1 ? 'item' : 'items'} · Estimated total{' '}
                <span className="font-mono">{formatCurrency(summary.totalEstimated)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAiEstimate}
              disabled={isEstimating}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${meta.borderAccent} ${meta.bgTint} ${meta.textAccent} hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap`}
            >
              {isEstimating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{isEstimating ? 'Estimating...' : 'AI Budget Estimator'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsAddingItem(true);
                setIsItemsExpanded(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Expense</span>
            </button>

            <button
              type="button"
              onClick={() => setIsItemsExpanded((prev) => !prev)}
              aria-expanded={isItemsExpanded}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isItemsExpanded ? 'Hide Items' : 'Show Items'}</span>
              {isItemsExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Summary Metrics Grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3">
            <label
              htmlFor={`total-budget-${project.id}`}
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              Total Budget
            </label>
            <div className="mt-1 flex items-center gap-1">
              <span className="text-base font-mono font-semibold text-slate-400">$</span>
              <input
                id={`total-budget-${project.id}`}
                type="number"
                min="0"
                step="any"
                value={budget.totalBudget || ''}
                onChange={(e) =>
                  onChangeBudget({
                    ...budget,
                    totalBudget: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                placeholder="0"
                className="w-full bg-transparent text-lg font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Spent (Actual)
            </p>
            <p className="mt-1 text-lg font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(summary.totalSpent)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Remaining Balance
            </p>
            <p
              className={`mt-1 text-lg font-mono font-semibold tabular-nums ${
                summary.isOverBudget
                  ? 'text-rose-600 dark:text-rose-400'
                  : summary.isNearLimit
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatCurrency(summary.remaining)}
            </p>
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {formatCurrency(summary.totalSpent)} of {formatCurrency(summary.totalBudget)} spent
            </span>
            <span
              className={`font-mono font-medium tabular-nums ${
                summary.isOverBudget
                  ? 'text-rose-600 dark:text-rose-400'
                  : summary.isNearLimit
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {summary.percentSpent}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barFillClass}`}
              style={{ width: `${Math.min(100, Math.max(0, summary.percentSpent))}%` }}
            />
          </div>
        </div>

        {budgetBanner && (
          <div
            role="status"
            className={`mt-4 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
              budgetBanner.type === 'error'
                ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <span>{budgetBanner.message}</span>
            <button
              type="button"
              onClick={() => setBudgetBanner(null)}
              aria-label="Dismiss budget notice"
              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Expandable Line Items Table */}
      {isItemsExpanded && (
        <div className="border-t border-slate-200 dark:border-slate-800">
          {(isAddingItem || editingItemId) && (
            <form
              onSubmit={handleSaveItem}
              className="p-4 bg-slate-50/80 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Item Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Lighting Package or Catering Deposit"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Category Tag
                </label>
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  {EXPENSE_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Estimated ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Actual ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={actualCost}
                  onChange={(e) => setActualCost(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 flex items-center justify-end gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer mr-1">
                  <input
                    type="checkbox"
                    checked={paid}
                    onChange={(e) => setPaid(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Paid</span>
                </label>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  {editingItemId ? 'Save' : 'Add'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  aria-label="Cancel expense form"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}

          {budget.items.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                No expense line items recorded yet
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Click &ldquo;Add Expense&rdquo; or run &ldquo;AI Budget Estimator&rdquo; to build a cost breakdown.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Item Name</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Estimated</th>
                    <th className="py-2.5 px-3 text-right">Actual</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {budget.items.map((item) => {
                    const overEst =
                      item.estimatedCost > 0 && item.actualCost > item.estimatedCost;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                          {item.name}
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                          {item.category}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatCurrency(item.estimatedCost)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${
                            overEst
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatCurrency(item.actualCost)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleTogglePaid(item.id)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                              item.paid
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {item.paid && <Check className="w-3 h-3" />}
                            <span>{item.paid ? 'Paid' : 'Unpaid'}</span>
                          </button>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              aria-label={`Edit ${item.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              aria-label={`Delete ${item.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
