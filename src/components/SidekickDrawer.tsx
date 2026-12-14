import { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../constants/categories';
import type {
  CreativeSidekickData,
  EventSidekickData,
  OtherPresetDetails,
  OtherSidekickData,
  Project,
  ProjectSidekickData,
  ProjectTask,
  SidekickPayload,
  TaskSidekickData,
} from '../types/project';
import { CategoryIcon } from './CategoryIcon';

interface SidekickDrawerProps {
  project: Project;
  payload: SidekickPayload | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onRegenerate: () => void;
  onAddTasks: (tasks: ProjectTask[]) => void;
  onApplyOtherFields?: (patch: Partial<OtherPresetDetails>) => void;
}

function formatPayloadAsText(payload: SidekickPayload): string {
  switch (payload.category) {
    case 'Event': {
      const d = payload.data;
      const timelineText = d.timeline
        .map((item) => `- ${item.timeSlot} | ${item.segment} (${item.owner}): ${item.details}`)
        .join('\n');
      const checklistText = d.vendorChecklist.map((v) => `- [ ] ${v}`).join('\n');
      return `${d.headline}\n\n${d.summary}\n\nRUN-OF-SHOW TIMELINE:\n${timelineText}\n\nVENDOR CHECKLIST:\n${checklistText}`;
    }
    case 'Creative': {
      const d = payload.data;
      const titles = d.titleIdeas.map((t, i) => `${i + 1}. ${t}`).join('\n');
      const hooks = d.hooksAndConcepts
        .map((c) => `* ${c.conceptTitle}\n  Hook: ${c.hook}\n  Visual: ${c.visualDirection}`)
        .join('\n\n');
      const beats = d.outlineBeats.map((b, i) => `${i + 1}. ${b}`).join('\n');
      return `${d.headline}\n\n${d.summary}\n\nTITLE IDEAS:\n${titles}\n\nCONCEPTS & HOOKS:\n${hooks}\n\nOUTLINE BEATS:\n${beats}`;
    }
    case 'Project': {
      const d = payload.data;
      return `${d.headline} [${d.statusBadge}]\n\nEXECUTIVE SUMMARY:\n${d.executiveSummary}\n\nCOMPLETED HIGHLIGHTS:\n${d.completedHighlights.map((x) => `- ${x}`).join('\n')}\n\nUPCOMING MILESTONES:\n${d.upcomingMilestones.map((x) => `- ${x}`).join('\n')}\n\nRISKS & ASKS:\n${d.risksAndAsks.map((x) => `- ${x}`).join('\n')}`;
    }
    case 'Task': {
      const d = payload.data;
      const steps = d.microSteps
        .map((s) => `${s.stepNumber}. [${s.duration}] ${s.action} — Tip: ${s.frictionBuster}`)
        .join('\n');
      return `${d.headline}\n\n${d.summary}\n\n5-MINUTE MICRO-STEPS:\n${steps}`;
    }
    case 'Other': {
      const d = payload.data;
      const milestones = d.suggestedMilestones
        .map((m) => `- ${m.title}: ${m.rationale}`)
        .join('\n');
      const fields = d.suggestedCustomFields
        .map((f) => `- ${f.label}: ${f.suggestedValue} (${f.whyUseful})`)
        .join('\n');
      return `${d.headline}\n\n${d.summary}\n\nSUGGESTED MILESTONES:\n${milestones}\n\nCUSTOM TRACKING FIELDS:\n${fields}`;
    }
  }
}

export function SidekickDrawer({
  project,
  payload,
  isLoading,
  error,
  onClose,
  onRegenerate,
  onAddTasks,
  onApplyOtherFields,
}: SidekickDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});

  const meta = CATEGORY_META[project.category];

  const handleCopy = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(formatPayloadAsText(payload));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const addSingleTask = (key: string, title: string, notes: string, estimatedTime = '15m') => {
    const task: ProjectTask = {
      id: `task-sk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      dueDate: '',
      priority: 'Medium',
      estimatedTime,
      notes,
      status: 'todo',
    };
    onAddTasks([task]);
    setAddedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const renderEventContent = (data: EventSidekickData) => (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {data.headline}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
          {data.summary}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
          Run-of-Show Timeline
        </h4>
        <div className="space-y-2.5">
          {data.timeline.map((slot, idx) => (
            <div
              key={`${slot.timeSlot}-${idx}`}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-medium text-purple-600 dark:text-purple-400 tabular-nums">
                  {slot.timeSlot}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {slot.owner}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1">
                {slot.segment}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{slot.details}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Vendor &amp; Logistics Checklist
          </h4>
          {data.vendorChecklist.length > 0 && !addedKeys['all-vendors'] && (
            <button
              type="button"
              onClick={() => {
                const batch: ProjectTask[] = data.vendorChecklist.map((item, idx) => ({
                  id: `task-ev-chk-${Date.now()}-${idx}`,
                  title: item,
                  dueDate: '',
                  priority: 'Medium',
                  estimatedTime: '20m',
                  notes: 'Added from Event Run-of-Show checklist',
                  status: 'todo',
                }));
                onAddTasks(batch);
                setAddedKeys((prev) => ({ ...prev, 'all-vendors': true }));
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add all as tasks</span>
            </button>
          )}
          {addedKeys['all-vendors'] && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Added to board
            </span>
          )}
        </div>
        <ul className="space-y-2">
          {data.vendorChecklist.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
            >
              <span>{item}</span>
              <button
                type="button"
                disabled={addedKeys[`v-${idx}`] || addedKeys['all-vendors']}
                onClick={() =>
                  addSingleTask(`v-${idx}`, item, 'Added from Event Run-of-Show checklist', '20m')
                }
                aria-label={`Add "${item}" as task`}
                className="shrink-0 text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 disabled:text-emerald-500 cursor-pointer disabled:cursor-default"
              >
                {addedKeys[`v-${idx}`] || addedKeys['all-vendors'] ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const renderCreativeContent = (data: CreativeSidekickData) => (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {data.headline}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
          {data.summary}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Title Ideas
        </h4>
        <ul className="space-y-1.5">
          {data.titleIdeas.map((title, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              {idx + 1}. {title}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Concepts &amp; Opening Hooks
        </h4>
        <div className="space-y-3">
          {data.hooksAndConcepts.map((c, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
            >
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                {c.conceptTitle}
              </p>
              <p className="text-xs text-slate-800 dark:text-slate-200">
                <span className="font-medium">Hook: </span>
                {c.hook}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium">Direction: </span>
                {c.visualDirection}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Outline / Shot Beats
          </h4>
          {data.outlineBeats.length > 0 && !addedKeys['all-beats'] && (
            <button
              type="button"
              onClick={() => {
                const batch: ProjectTask[] = data.outlineBeats.map((beat, idx) => ({
                  id: `task-cr-beat-${Date.now()}-${idx}`,
                  title: beat,
                  dueDate: '',
                  priority: 'Medium',
                  estimatedTime: '45m',
                  notes: 'Added from Creative Brief & Hook Polisher',
                  status: 'todo',
                }));
                onAddTasks(batch);
                setAddedKeys((prev) => ({ ...prev, 'all-beats': true }));
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add beats as tasks</span>
            </button>
          )}
          {addedKeys['all-beats'] && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Added to board
            </span>
          )}
        </div>
        <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          {data.outlineBeats.map((beat, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
            >
              <span className="font-mono text-slate-400 mr-2">{idx + 1}.</span>
              {beat}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );

  const renderProjectContent = (data: ProjectSidekickData) => (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {data.headline}
        </h3>
        <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 whitespace-nowrap shrink-0">
          {data.statusBadge}
        </span>
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
          Executive Summary
        </h4>
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {data.executiveSummary}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Completed Highlights
        </h4>
        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          {data.completedHighlights.map((item, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
            >
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Upcoming Milestones
        </h4>
        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          {data.upcomingMilestones.map((item, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
            >
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Risks &amp; Stakeholder Asks
        </h4>
        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          {data.risksAndAsks.map((item, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 px-3 py-2"
            >
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const renderTaskContent = (data: TaskSidekickData) => (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {data.headline}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
          {data.summary}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          5-Minute Starter Steps
        </h4>
        {data.microSteps.length > 0 && !addedKeys['all-micro'] && (
          <button
            type="button"
            onClick={() => {
              const batch: ProjectTask[] = data.microSteps.map((s, idx) => ({
                id: `task-micro-${Date.now()}-${idx}`,
                title: s.action,
                dueDate: '',
                priority: 'Medium',
                estimatedTime: s.duration || '5m',
                notes: s.frictionBuster,
                status: 'todo',
              }));
              onAddTasks(batch);
              setAddedKeys((prev) => ({ ...prev, 'all-micro': true }));
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add all to board</span>
          </button>
        )}
        {addedKeys['all-micro'] && (
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            Added to board
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {data.microSteps.map((step, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                Step {step.stepNumber} · {step.duration}
              </span>
              <button
                type="button"
                disabled={addedKeys[`m-${idx}`] || addedKeys['all-micro']}
                onClick={() =>
                  addSingleTask(
                    `m-${idx}`,
                    step.action,
                    step.frictionBuster,
                    step.duration || '5m',
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:text-emerald-500 cursor-pointer disabled:cursor-default"
              >
                {addedKeys[`m-${idx}`] || addedKeys['all-micro'] ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3 h-3" />
                    <span>Add task</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1">
              {step.action}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {step.frictionBuster}
            </p>
          </div>
        ))}
      </div>
    </div>
  );

  const renderOtherContent = (data: OtherSidekickData) => (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {data.headline}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
          {data.summary}
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Suggested Milestones
          </h4>
          {data.suggestedMilestones.length > 0 && !addedKeys['all-other-ms'] && (
            <button
              type="button"
              onClick={() => {
                const batch: ProjectTask[] = data.suggestedMilestones.map((m, idx) => ({
                  id: `task-oth-${Date.now()}-${idx}`,
                  title: m.title,
                  dueDate: '',
                  priority: 'Medium',
                  estimatedTime: '1h',
                  notes: m.rationale,
                  status: 'todo',
                }));
                onAddTasks(batch);
                setAddedKeys((prev) => ({ ...prev, 'all-other-ms': true }));
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add milestones as tasks</span>
            </button>
          )}
          {addedKeys['all-other-ms'] && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Added to board
            </span>
          )}
        </div>
        <div className="space-y-2">
          {data.suggestedMilestones.map((m, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-3"
            >
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{m.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{m.rationale}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Suggested Tracking Fields
          </h4>
          {onApplyOtherFields &&
            data.suggestedCustomFields.length >= 2 &&
            !addedKeys['applied-fields'] && (
              <button
                type="button"
                onClick={() => {
                  onApplyOtherFields({
                    customField1Label: data.suggestedCustomFields[0].label,
                    customField1Value: data.suggestedCustomFields[0].suggestedValue,
                    customField2Label: data.suggestedCustomFields[1].label,
                    customField2Value: data.suggestedCustomFields[1].suggestedValue,
                  });
                  setAddedKeys((prev) => ({ ...prev, 'applied-fields': true }));
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Apply top 2 to Preset Fields</span>
              </button>
            )}
          {addedKeys['applied-fields'] && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Applied to presets
            </span>
          )}
        </div>
        <div className="space-y-2">
          {data.suggestedCustomFields.map((f, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3"
            >
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">{f.label}</p>
              <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                {f.suggestedValue}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{f.whyUseful}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={meta.sidekickLabel}
    >
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="w-full max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`p-1.5 rounded-md ${meta.bgTint} ${meta.textAccent}`}>
              <CategoryIcon category={project.category} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {meta.sidekickLabel}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {meta.sidekickSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {payload && !isLoading && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copy to clipboard"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddedKeys({});
                    onRegenerate();
                  }}
                  title="Regenerate"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="h-64 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className={`w-6 h-6 animate-spin ${meta.textAccent}`} />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Running {meta.sidekickLabel}...
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Reading {project.category} preset details and {project.tasks.length} tasks.
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-700 dark:text-rose-300 space-y-3">
              <p>{error}</p>
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 text-white font-medium hover:bg-rose-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : payload ? (
            <>
              {payload.category === 'Event' && renderEventContent(payload.data)}
              {payload.category === 'Creative' && renderCreativeContent(payload.data)}
              {payload.category === 'Project' && renderProjectContent(payload.data)}
              {payload.category === 'Task' && renderTaskContent(payload.data)}
              {payload.category === 'Other' && renderOtherContent(payload.data)}
            </>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Sparkles className="w-5 h-5" />
              <span>Ready to generate insights.</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
