import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatCurrency } from '../constants/categories';
import type { ProjectSupplies, SupplyItem, SupplyStatus } from '../types/project';

interface SuppliesPanelProps {
  supplies: ProjectSupplies;
  onChangeSupplies: (next: ProjectSupplies) => void;
}

const SUPPLY_CATEGORIES = [
  'General',
  'Materials',
  'Tools',
  'Tech & AV',
  'Decor',
  'Food & Drink',
  'Print',
  'Other',
];

const STATUS_META: Record<SupplyStatus, { label: string; className: string }> = {
  needed: {
    label: 'Needed',
    className:
      'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300',
  },
  ordered: {
    label: 'Ordered',
    className:
      'border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300',
  },
  have: {
    label: 'Have',
    className:
      'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
  },
};

export function SuppliesPanel({ supplies, onChangeSupplies }: SuppliesPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [filter, setFilter] = useState<'all' | SupplyStatus>('all');
  const [copied, setCopied] = useState(false);

  // Add item form state
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [category, setCategory] = useState('General');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [notes, setNotes] = useState('');

  const summary = useMemo(() => {
    const items = supplies.items;
    const total = items.length;
    const haveCount = items.filter((i) => i.status === 'have').length;
    const orderedCount = items.filter((i) => i.status === 'ordered').length;
    const neededCount = items.filter((i) => i.status === 'needed').length;
    const estTotal = items.reduce((sum, i) => sum + (Number(i.estimatedCost) || 0), 0);
    const estRemaining = items
      .filter((i) => i.status === 'needed')
      .reduce((sum, i) => sum + (Number(i.estimatedCost) || 0), 0);
    const percent = total > 0 ? Math.round((haveCount / total) * 100) : 0;
    return { total, haveCount, orderedCount, neededCount, estTotal, estRemaining, percent };
  }, [supplies.items]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return supplies.items;
    return supplies.items.filter((i) => i.status === filter);
  }, [supplies.items, filter]);

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const costNum = estimatedCost.trim() ? Math.max(0, Number(estimatedCost) || 0) : undefined;
    const newItem: SupplyItem = {
      id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmedName,
      quantity: quantity.trim() || '1',
      category,
      status: 'needed',
      notes: notes.trim(),
      estimatedCost: costNum,
    };

    onChangeSupplies({
      ...supplies,
      items: [newItem, ...supplies.items],
    });

    setName('');
    setQuantity('1');
    setEstimatedCost('');
    setNotes('');
  };

  const handleUpdateItem = (id: string, patch: Partial<SupplyItem>) => {
    onChangeSupplies({
      ...supplies,
      items: supplies.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  const handleRemoveItem = (id: string) => {
    onChangeSupplies({
      ...supplies,
      items: supplies.items.filter((item) => item.id !== id),
    });
  };

  const handleCopyChecklist = async () => {
    const lines = supplies.items.map((item) => {
      const box = item.status === 'have' ? '[x]' : item.status === 'ordered' ? '[~]' : '[ ]';
      const qty = item.quantity ? ` (x${item.quantity})` : '';
      const cost = item.estimatedCost ? ` — ~${formatCurrency(item.estimatedCost)}` : '';
      const note = item.notes ? ` · ${item.notes}` : '';
      return `${box} ${item.name}${qty} [${item.category}]${cost}${note}`;
    });
    const text = lines.length > 0 ? lines.join('\n') : 'No supplies listed yet.';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors rounded-xl cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="p-1.5 rounded-md bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400">
            <Package className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Supplies List
              </h2>
              <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {summary.haveCount}/{summary.total} ready
              </span>
              {summary.neededCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60">
                  {summary.neededCount} needed
                </span>
              )}
            </div>
            {!isExpanded && summary.total > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {summary.percent}% ready
                {summary.estTotal > 0 ? ` · Est. ${formatCurrency(summary.estTotal)} total` : ''}
              </p>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
          <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-4">
          {/* Quick Progress & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${summary.total})` },
                  { id: 'needed', label: `Needed (${summary.neededCount})` },
                  { id: 'ordered', label: `Ordered (${summary.orderedCount})` },
                  { id: 'have', label: `Have (${summary.haveCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {summary.total > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyChecklist()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Checklist'}</span>
              </button>
            )}
          </div>

          {summary.total > 0 && (
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-violet-500 transition-all duration-300"
                style={{ width: `${summary.percent}%` }}
              />
            </div>
          )}

          {/* Add Supply Item Form */}
          <form
            onSubmit={handleAddItem}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Add item (e.g., Extension cord, Poster paper, Markers)..."
              className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
            <input
              type="text"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Qty"
              aria-label="Quantity"
              className="sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Supply category"
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              {SUPPLY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={estimatedCost}
              onChange={(e) => setEstimatedCost(e.target.value)}
              placeholder="Est. $"
              aria-label="Estimated cost"
              className="sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Store / notes (optional)"
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!name.trim()}
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Item</span>
            </button>
          </form>

          {/* Items List */}
          {visibleItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-5">
              {summary.total === 0
                ? 'Track materials, tools, decor, or packing items right here.'
                : 'No items match this filter.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {visibleItems.map((item) => {
                const isReady = item.status === 'have';
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap sm:flex-nowrap items-center gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                      isReady
                        ? 'bg-slate-50/70 dark:bg-slate-950/30'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateItem(item.id, { status: isReady ? 'needed' : 'have' })
                      }
                      aria-label={isReady ? 'Mark as needed' : 'Mark as have'}
                      className="shrink-0 text-slate-400 hover:text-emerald-600 cursor-pointer"
                    >
                      {isReady ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-medium ${
                            isReady
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.quantity && (
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            ×{item.quantity}
                          </span>
                        )}
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300">
                          {item.category}
                        </span>
                      </div>
                      {item.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    {typeof item.estimatedCost === 'number' && item.estimatedCost > 0 && (
                      <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400 shrink-0">
                        ~{formatCurrency(item.estimatedCost)}
                      </span>
                    )}

                    <select
                      value={item.status}
                      onChange={(e) =>
                        handleUpdateItem(item.id, { status: e.target.value as SupplyStatus })
                      }
                      aria-label={`Status for ${item.name}`}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer shrink-0 ${
                        STATUS_META[item.status].className
                      }`}
                    >
                      <option value="needed">Needed</option>
                      <option value="ordered">Ordered</option>
                      <option value="have">Have</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional Cost Summary Footer */}
          {summary.estTotal > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-4 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>
                Still needed: <strong className="text-slate-800 dark:text-slate-200">{formatCurrency(summary.estRemaining)}</strong>
              </span>
              <span>
                Total est.: <strong className="text-slate-800 dark:text-slate-200">{formatCurrency(summary.estTotal)}</strong>
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
