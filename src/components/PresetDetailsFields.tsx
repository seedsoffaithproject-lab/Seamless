import type {
  CreativePresetDetails,
  EventPresetDetails,
  OtherPresetDetails,
  PresetDetailsByCategory,
  ProjectCategory,
  ProjectPresetDetails,
  TaskPriority,
  TaskPresetDetails,
} from '../types/project';
import { TASK_PRIORITIES } from '../constants/categories';

interface PresetDetailsFieldsProps {
  category: ProjectCategory;
  details: PresetDetailsByCategory;
  onChange: (updated: PresetDetailsByCategory) => void;
  compact?: boolean;
}

const inputBaseClass =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20 focus:border-slate-400 dark:focus:border-slate-500 transition-colors';

const labelBaseClass =
  'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';

export function PresetDetailsFields({
  category,
  details,
  onChange,
  compact = false,
}: PresetDetailsFieldsProps) {
  const gridClass = compact
    ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
    : 'grid grid-cols-1 sm:grid-cols-2 gap-4';

  if (category === 'Event') {
    const d = details as EventPresetDetails;
    const update = (patch: Partial<EventPresetDetails>) => onChange({ ...d, ...patch });
    return (
      <div className={gridClass}>
        <div>
          <label className={labelBaseClass}>Event Date &amp; Time</label>
          <input
            type="text"
            value={d.eventDateTime}
            onChange={(e) => update({ eventDateTime: e.target.value })}
            placeholder="e.g. 2027-02-18 09:00"
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Venue / Location</label>
          <input
            type="text"
            value={d.venueLocation}
            onChange={(e) => update({ venueLocation: e.target.value })}
            placeholder="e.g. Pier 27 Pavilion, San Francisco"
            className={inputBaseClass}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Estimated Guest Count</label>
          <input
            type="text"
            inputMode="numeric"
            value={d.estimatedGuestCount}
            onChange={(e) => update({ estimatedGuestCount: e.target.value })}
            placeholder="e.g. 150"
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Theme / Dress Code</label>
          <input
            type="text"
            value={d.themeDressCode}
            onChange={(e) => update({ themeDressCode: e.target.value })}
            placeholder="e.g. Architectural Minimal · Smart Casual"
            className={inputBaseClass}
          />
        </div>
        <div className={compact ? 'md:col-span-2 lg:col-span-2' : 'sm:col-span-2'}>
          <label className={labelBaseClass}>Key Vendors / Contacts</label>
          <input
            type="text"
            value={d.keyVendorsContacts}
            onChange={(e) => update({ keyVendorsContacts: e.target.value })}
            placeholder="e.g. Catering: Hearth & Table · AV: BayStage Productions"
            className={inputBaseClass}
          />
        </div>
      </div>
    );
  }

  if (category === 'Creative') {
    const d = details as CreativePresetDetails;
    const update = (patch: Partial<CreativePresetDetails>) => onChange({ ...d, ...patch });
    return (
      <div className={gridClass}>
        <div>
          <label className={labelBaseClass}>Medium / Format</label>
          <input
            type="text"
            value={d.mediumFormat}
            onChange={(e) => update({ mediumFormat: e.target.value })}
            placeholder="e.g. Video, Design, Writing, Music"
            className={inputBaseClass}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Target Audience / Platform</label>
          <input
            type="text"
            value={d.targetAudiencePlatform}
            onChange={(e) => update({ targetAudiencePlatform: e.target.value })}
            placeholder="e.g. Product Designers · YouTube & Newsletter"
            className={inputBaseClass}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Hard Publishing Deadline</label>
          <input
            type="date"
            value={d.hardPublishingDeadline}
            onChange={(e) => update({ hardPublishingDeadline: e.target.value })}
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Deliverable Specs / Dimensions</label>
          <input
            type="text"
            value={d.deliverableSpecsDimensions}
            onChange={(e) => update({ deliverableSpecsDimensions: e.target.value })}
            placeholder="e.g. 3840x2160 24fps + 9:16 social cutdowns"
            className={inputBaseClass}
          />
        </div>
        <div className={compact ? 'md:col-span-2 lg:col-span-2' : 'sm:col-span-2'}>
          <label className={labelBaseClass}>Mood / Aesthetic Keywords</label>
          <input
            type="text"
            value={d.moodAestheticKeywords}
            onChange={(e) => update({ moodAestheticKeywords: e.target.value })}
            placeholder="e.g. Editorial contrast, tactile grain, warm tungsten"
            className={inputBaseClass}
          />
        </div>
      </div>
    );
  }

  if (category === 'Project') {
    const d = details as ProjectPresetDetails;
    const update = (patch: Partial<ProjectPresetDetails>) => onChange({ ...d, ...patch });
    return (
      <div className={gridClass}>
        <div className={compact ? 'md:col-span-2 lg:col-span-3' : 'sm:col-span-2'}>
          <label className={labelBaseClass}>Project Objective / Scope Summary</label>
          <textarea
            rows={2}
            value={d.objectiveScopeSummary}
            onChange={(e) => update({ objectiveScopeSummary: e.target.value })}
            placeholder="Summarize the scope, core deliverables, and boundaries..."
            className={inputBaseClass}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Start Date</label>
          <input
            type="date"
            value={d.startDate}
            onChange={(e) => update({ startDate: e.target.value })}
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Target Launch Date</label>
          <input
            type="date"
            value={d.targetLaunchDate}
            onChange={(e) => update({ targetLaunchDate: e.target.value })}
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Risk Level</label>
          <select
            value={d.riskLevel}
            onChange={(e) => update({ riskLevel: e.target.value as 'Low' | 'Medium' | 'High' })}
            className={inputBaseClass}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
        </div>
        <div>
          <label className={labelBaseClass}>Lead Owner &amp; Stakeholders</label>
          <input
            type="text"
            value={d.leadOwnerStakeholders}
            onChange={(e) => update({ leadOwnerStakeholders: e.target.value })}
            placeholder="e.g. Lead: Elena · Stakeholders: Billing, CS"
            className={inputBaseClass}
          />
        </div>
        <div className={compact ? 'md:col-span-2' : 'sm:col-span-2'}>
          <label className={labelBaseClass}>Primary Success Metric (KPI)</label>
          <input
            type="text"
            value={d.primarySuccessMetric}
            onChange={(e) => update({ primarySuccessMetric: e.target.value })}
            placeholder="e.g. Reduce support tickets by 40% within 60 days"
            className={inputBaseClass}
          />
        </div>
      </div>
    );
  }

  if (category === 'Task') {
    const d = details as TaskPresetDetails;
    const update = (patch: Partial<TaskPresetDetails>) => onChange({ ...d, ...patch });
    return (
      <div className={gridClass}>
        <div>
          <label className={labelBaseClass}>Priority Level</label>
          <select
            value={d.priorityLevel}
            onChange={(e) => update({ priorityLevel: e.target.value as TaskPriority })}
            className={inputBaseClass}
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelBaseClass}>Due Date &amp; Time</label>
          <input
            type="text"
            value={d.dueDateTime}
            onChange={(e) => update({ dueDateTime: e.target.value })}
            placeholder="e.g. 2027-01-12 17:00"
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Estimated Time (Hours)</label>
          <input
            type="text"
            inputMode="decimal"
            value={d.estimatedTimeHours}
            onChange={(e) => update({ estimatedTimeHours: e.target.value })}
            placeholder="e.g. 3.5"
            className={`${inputBaseClass} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelBaseClass}>Context / Location</label>
          <input
            type="text"
            value={d.contextLocation}
            onChange={(e) => update({ contextLocation: e.target.value })}
            placeholder="e.g. Computer, Errands, Phone"
            className={inputBaseClass}
          />
        </div>
        <div className={compact ? 'md:col-span-2 lg:col-span-2' : 'sm:col-span-2'}>
          <label className={labelBaseClass}>Blocking / Prerequisite Notes</label>
          <input
            type="text"
            value={d.blockingPrerequisiteNotes}
            onChange={(e) => update({ blockingPrerequisiteNotes: e.target.value })}
            placeholder="e.g. Waiting on finance sign-off before submitting"
            className={inputBaseClass}
          />
        </div>
      </div>
    );
  }

  // Category: Other
  const d = details as OtherPresetDetails;
  const update = (patch: Partial<OtherPresetDetails>) => onChange({ ...d, ...patch });
  return (
    <div className={gridClass}>
      <div className={compact ? 'lg:col-span-2' : 'sm:col-span-2'}>
        <label className={labelBaseClass}>General Goal / Purpose</label>
        <input
          type="text"
          value={d.generalGoalPurpose}
          onChange={(e) => update({ generalGoalPurpose: e.target.value })}
          placeholder="Describe the core objective..."
          className={inputBaseClass}
        />
      </div>
      <div>
        <label className={labelBaseClass}>Target Completion Date</label>
        <input
          type="date"
          value={d.targetCompletionDate}
          onChange={(e) => update({ targetCompletionDate: e.target.value })}
          className={`${inputBaseClass} tabular-nums`}
        />
      </div>

      <div className="sm:col-span-1">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <input
            type="text"
            aria-label="Custom Field 1 Label"
            value={d.customField1Label}
            onChange={(e) => update({ customField1Label: e.target.value })}
            placeholder="Custom Field 1"
            className="w-full text-xs font-medium text-slate-600 dark:text-slate-300 bg-transparent border-b border-dashed border-slate-300 dark:border-slate-700 focus:outline-none focus:border-amber-500 pb-0.5"
          />
        </div>
        <input
          type="text"
          value={d.customField1Value}
          onChange={(e) => update({ customField1Value: e.target.value })}
          placeholder="Value for custom field 1"
          className={inputBaseClass}
        />
      </div>

      <div className="sm:col-span-1">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <input
            type="text"
            aria-label="Custom Field 2 Label"
            value={d.customField2Label}
            onChange={(e) => update({ customField2Label: e.target.value })}
            placeholder="Custom Field 2"
            className="w-full text-xs font-medium text-slate-600 dark:text-slate-300 bg-transparent border-b border-dashed border-slate-300 dark:border-slate-700 focus:outline-none focus:border-amber-500 pb-0.5"
          />
        </div>
        <input
          type="text"
          value={d.customField2Value}
          onChange={(e) => update({ customField2Value: e.target.value })}
          placeholder="Value for custom field 2"
          className={inputBaseClass}
        />
      </div>

      <div className={compact ? 'md:col-span-2 lg:col-span-3' : 'sm:col-span-2'}>
        <label className={labelBaseClass}>Freeform Notes</label>
        <textarea
          rows={2}
          value={d.freeformNotes}
          onChange={(e) => update({ freeformNotes: e.target.value })}
          placeholder="Additional context, links, or constraints..."
          className={inputBaseClass}
        />
      </div>
    </div>
  );
}
