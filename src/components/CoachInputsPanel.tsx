import { useState } from 'react';
import { Ban, CheckCircle2, SlidersHorizontal, Target, TrendingUp } from 'lucide-react';
import type { CoachBriefInputs } from '../types/project';

type BriefTabId = 'objectiveStatement' | 'measurableOutcomes' | 'nonGoals' | 'constraints';

interface BriefTabDef {
  id: BriefTabId;
  label: string;
  shortLabel: string;
  placeholder: string;
  helper: string;
  icon: typeof Target;
}

const BRIEF_TABS: BriefTabDef[] = [
  {
    id: 'objectiveStatement',
    label: 'Objective Statement',
    shortLabel: 'Objective',
    placeholder: 'State clearly what you want to achieve and why it matters...',
    helper: 'Keep it concise — one or two sentences that define the core purpose.',
    icon: Target,
  },
  {
    id: 'measurableOutcomes',
    label: 'Measurable Outcomes',
    shortLabel: 'Outcomes',
    placeholder: 'e.g., 25 attendees registered, 3 pilot episodes published, 100% receipts filed by Friday...',
    helper: 'List concrete numbers, deliverables, or signals that prove this succeeded.',
    icon: TrendingUp,
  },
  {
    id: 'nonGoals',
    label: 'Non-Goals',
    shortLabel: 'Non-Goals',
    placeholder: 'e.g., Not building a custom app, no paid ads this round, skipping merch for launch...',
    helper: 'Call out what is explicitly out of scope so this plan stays focused.',
    icon: Ban,
  },
  {
    id: 'constraints',
    label: 'Constraints & Notes',
    shortLabel: 'Constraints',
    placeholder: 'e.g., Budget cap of $500, weekends only, must use free tools...',
    helper: 'Capture any boundaries, assumptions, or background context.',
    icon: SlidersHorizontal,
  },
];

interface CoachInputsPanelProps {
  value: CoachBriefInputs;
  onChange: (next: CoachBriefInputs) => void;
  accent?: 'indigo' | 'emerald';
  linkedProjectTitle?: string | null;
  compact?: boolean;
}

export function CoachInputsPanel({
  value,
  onChange,
  accent = 'indigo',
  linkedProjectTitle,
  compact = false,
}: CoachInputsPanelProps) {
  const [activeTab, setActiveTab] = useState<BriefTabId>('objectiveStatement');

  const activeDef = BRIEF_TABS.find((t) => t.id === activeTab) ?? BRIEF_TABS[0];
  const filledCount = BRIEF_TABS.filter((t) => Boolean(value[t.id]?.trim())).length;

  const focusRingClass =
    accent === 'emerald'
      ? 'focus:ring-emerald-500/25 focus:border-emerald-400 dark:focus:border-emerald-700'
      : 'focus:ring-indigo-500/25 focus:border-indigo-400 dark:focus:border-indigo-700';

  const activeTabClass =
    accent === 'emerald'
      ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
      : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs';

  const dotClass = accent === 'emerald' ? 'bg-emerald-500' : 'bg-indigo-500';

  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Planning Brief Inputs
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
            {filledCount}/{BRIEF_TABS.length} filled
          </span>
        </div>

        {linkedProjectTitle && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[220px]">
              Synced to {linkedProjectTitle}
            </span>
          </span>
        )}
      </div>

      {/* Input Section Tabs */}
      <div
        role="tablist"
        aria-label="Coaching planning brief sections"
        className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
      >
        {BRIEF_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const hasText = Boolean(value[tab.id]?.trim());
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? activeTabClass
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
              {hasText && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`}
                  aria-label="Filled"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab Input Area */}
      <div className="space-y-1.5">
        <label
          htmlFor={`coach-brief-${activeDef.id}-${compact ? 'setup' : 'walk'}`}
          className="block text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          {activeDef.label}
        </label>
        <textarea
          id={`coach-brief-${activeDef.id}-${compact ? 'setup' : 'walk'}`}
          rows={compact ? 2 : 3}
          value={value[activeDef.id] ?? ''}
          onChange={(e) =>
            onChange({
              ...value,
              [activeDef.id]: e.target.value,
            })
          }
          placeholder={activeDef.placeholder}
          className={`w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-slate-900 transition-colors resize-y ${focusRingClass}`}
        />
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{activeDef.helper}</p>
      </div>
    </div>
  );
}
