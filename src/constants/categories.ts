import type {
  CreativePresetDetails,
  EventPresetDetails,
  FolderColor,
  OtherPresetDetails,
  PresetDetailsByCategory,
  Project,
  ProjectBudget,
  ProjectCategory,
  ProjectPresetDetails,
  ProjectStatus,
  ProjectSupplies,
  TaskPriority,
  TaskPresetDetails,
  TaskStatus,
} from '../types/project';

export interface CategoryMeta {
  id: ProjectCategory;
  label: string;
  description: string;
  sidekickLabel: string;
  sidekickSubtitle: string;
  textAccent: string;
  bgTint: string;
  borderAccent: string;
  progressFill: string;
  activeTabClass: string;
}

export const CATEGORIES: ProjectCategory[] = ['Event', 'Creative', 'Project', 'Task', 'Other'];

export const PROJECT_STATUSES: ProjectStatus[] = ['Planning', 'In Progress', 'On Hold', 'Completed'];

export const TASK_PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export const TASK_STATUS_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'done', label: 'Done' },
];

export const FOLDER_COLORS: FolderColor[] = [
  'slate',
  'blue',
  'purple',
  'rose',
  'emerald',
  'amber',
];

export const FOLDER_COLOR_META: Record<
  FolderColor,
  {
    label: string;
    swatch: string;
    iconText: string;
    activeClass: string;
    badgeClass: string;
  }
> = {
  slate: {
    label: 'Slate',
    swatch: 'bg-slate-500',
    iconText: 'text-slate-600 dark:text-slate-400',
    activeClass:
      'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  blue: {
    label: 'Blue',
    swatch: 'bg-blue-500',
    iconText: 'text-blue-600 dark:text-blue-400',
    activeClass:
      'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  },
  purple: {
    label: 'Purple',
    swatch: 'bg-purple-500',
    iconText: 'text-purple-600 dark:text-purple-400',
    activeClass:
      'bg-purple-600 text-white border-purple-600 dark:bg-purple-500 dark:border-purple-500',
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/70',
  },
  rose: {
    label: 'Coral',
    swatch: 'bg-rose-500',
    iconText: 'text-rose-600 dark:text-rose-400',
    activeClass:
      'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:border-rose-500',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
  },
  emerald: {
    label: 'Emerald',
    swatch: 'bg-emerald-500',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    activeClass:
      'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:border-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  },
  amber: {
    label: 'Amber',
    swatch: 'bg-amber-500',
    iconText: 'text-amber-600 dark:text-amber-400',
    activeClass:
      'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:border-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  },
};

export const CATEGORY_META: Record<ProjectCategory, CategoryMeta> = {
  Event: {
    id: 'Event',
    label: 'Event',
    description: 'Conferences, launches, dinners, and live schedules',
    sidekickLabel: 'Generate Run-of-Show',
    sidekickSubtitle: 'Minute-by-minute timeline & vendor checklist',
    textAccent: 'text-purple-600 dark:text-purple-400',
    bgTint: 'bg-purple-50 dark:bg-purple-950/50',
    borderAccent: 'border-purple-200 dark:border-purple-800/70',
    progressFill: 'bg-purple-600 dark:bg-purple-400',
    activeTabClass: 'bg-purple-600 text-white dark:bg-purple-500',
  },
  Creative: {
    id: 'Creative',
    label: 'Creative',
    description: 'Video shoots, editorial pieces, music, and design',
    sidekickLabel: 'Creative Brief & Hook Polisher',
    sidekickSubtitle: 'Titles, hooks, concepts & outline beats',
    textAccent: 'text-rose-600 dark:text-rose-400',
    bgTint: 'bg-rose-50 dark:bg-rose-950/50',
    borderAccent: 'border-rose-200 dark:border-rose-800/70',
    progressFill: 'bg-rose-600 dark:bg-rose-400',
    activeTabClass: 'bg-rose-600 text-white dark:bg-rose-500',
  },
  Project: {
    id: 'Project',
    label: 'Project',
    description: 'Product launches, engineering sprints, and initiatives',
    sidekickLabel: 'Draft Stakeholder Update',
    sidekickSubtitle: 'Executive summary, milestones & risks',
    textAccent: 'text-blue-600 dark:text-blue-400',
    bgTint: 'bg-blue-50 dark:bg-blue-950/50',
    borderAccent: 'border-blue-200 dark:border-blue-800/70',
    progressFill: 'bg-blue-600 dark:bg-blue-400',
    activeTabClass: 'bg-blue-600 text-white dark:bg-blue-500',
  },
  Task: {
    id: 'Task',
    label: 'Task',
    description: 'Focused deliverables, errands, and deep-work blocks',
    sidekickLabel: '5-Minute Micro-Step Breaker',
    sidekickSubtitle: 'Low-friction starter steps to build momentum',
    textAccent: 'text-emerald-600 dark:text-emerald-400',
    bgTint: 'bg-emerald-50 dark:bg-emerald-950/50',
    borderAccent: 'border-emerald-200 dark:border-emerald-800/70',
    progressFill: 'bg-emerald-600 dark:bg-emerald-400',
    activeTabClass: 'bg-emerald-600 text-white dark:bg-emerald-500',
  },
  Other: {
    id: 'Other',
    label: 'Other',
    description: 'Custom workflows with flexible user-defined fields',
    sidekickLabel: 'Suggest Custom Structure',
    sidekickSubtitle: 'Tailored milestones & tracking fields',
    textAccent: 'text-amber-600 dark:text-amber-400',
    bgTint: 'bg-amber-50 dark:bg-amber-950/50',
    borderAccent: 'border-amber-200 dark:border-amber-800/70',
    progressFill: 'bg-amber-600 dark:bg-amber-400',
    activeTabClass: 'bg-amber-600 text-white dark:bg-amber-500',
  },
};

export function createDefaultBudget(enabled = false, totalBudget = 0): ProjectBudget {
  return {
    enabled,
    totalBudget,
    items: [],
  };
}

export function createDefaultSupplies(enabled = false): ProjectSupplies {
  return {
    enabled,
    items: [],
  };
}

export function createDefaultPresetDetails(category: ProjectCategory): PresetDetailsByCategory {
  switch (category) {
    case 'Event':
      return {
        eventDateTime: '',
        venueLocation: '',
        estimatedGuestCount: '',
        themeDressCode: '',
        keyVendorsContacts: '',
      } satisfies EventPresetDetails;
    case 'Creative':
      return {
        mediumFormat: '',
        targetAudiencePlatform: '',
        moodAestheticKeywords: '',
        deliverableSpecsDimensions: '',
        hardPublishingDeadline: '',
      } satisfies CreativePresetDetails;
    case 'Project':
      return {
        objectiveScopeSummary: '',
        startDate: '',
        targetLaunchDate: '',
        leadOwnerStakeholders: '',
        primarySuccessMetric: '',
        riskLevel: 'Medium',
      } satisfies ProjectPresetDetails;
    case 'Task':
      return {
        priorityLevel: 'Medium',
        dueDateTime: '',
        estimatedTimeHours: '',
        contextLocation: '',
        blockingPrerequisiteNotes: '',
      } satisfies TaskPresetDetails;
    case 'Other':
      return {
        generalGoalPurpose: '',
        targetCompletionDate: '',
        customField1Label: 'Custom Field 1',
        customField1Value: '',
        customField2Label: 'Custom Field 2',
        customField2Value: '',
        freeformNotes: '',
      } satisfies OtherPresetDetails;
  }
}

export function getProjectTargetDate(project: Project): string {
  const details = project.presetDetails;
  switch (project.category) {
    case 'Event': {
      const d = details as EventPresetDetails;
      return d.eventDateTime?.trim() || 'Date TBD';
    }
    case 'Creative': {
      const d = details as CreativePresetDetails;
      return d.hardPublishingDeadline?.trim() || 'Deadline TBD';
    }
    case 'Project': {
      const d = details as ProjectPresetDetails;
      return d.targetLaunchDate?.trim() || 'Launch TBD';
    }
    case 'Task': {
      const d = details as TaskPresetDetails;
      return d.dueDateTime?.trim() || 'Due TBD';
    }
    case 'Other': {
      const d = details as OtherPresetDetails;
      return d.targetCompletionDate?.trim() || 'Target TBD';
    }
  }
}

export function getProjectProgress(project: Project): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = project.tasks.length;
  if (total === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const completed = project.tasks.filter((t) => t.status === 'done').length;
  const percent = Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export function getBudgetSummary(budget: ProjectBudget): {
  totalBudget: number;
  totalEstimated: number;
  totalSpent: number;
  remaining: number;
  percentSpent: number;
  isOverBudget: boolean;
  isNearLimit: boolean;
} {
  const totalBudget = Number(budget.totalBudget) || 0;
  const totalEstimated = budget.items.reduce(
    (sum, item) => sum + (Number(item.estimatedCost) || 0),
    0,
  );
  const totalSpent = budget.items.reduce(
    (sum, item) => sum + (Number(item.actualCost) || 0),
    0,
  );
  const remaining = totalBudget - totalSpent;
  const percentSpent =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : totalSpent > 0 ? 100 : 0;

  return {
    totalBudget,
    totalEstimated,
    totalSpent,
    remaining,
    percentSpent,
    isOverBudget: totalBudget > 0 ? totalSpent > totalBudget : false,
    isNearLimit: totalBudget > 0 ? totalSpent >= totalBudget * 0.85 && totalSpent <= totalBudget : false,
  };
}

export function formatCurrency(amount: number): string {
  const absFormatted = Math.abs(amount).toLocaleString('en-US', {
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  });
  return amount < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

function extractSummaryAndDate(project: Project): { summary: string; dateIso: string } {
  const d = project.presetDetails;
  switch (project.category) {
    case 'Event': {
      const ev = d as EventPresetDetails;
      const parts = [
        ev.venueLocation ? `Venue: ${ev.venueLocation}` : '',
        ev.estimatedGuestCount ? `Guests: ${ev.estimatedGuestCount}` : '',
        ev.themeDressCode ? `Theme: ${ev.themeDressCode}` : '',
        ev.keyVendorsContacts ? `Vendors: ${ev.keyVendorsContacts}` : '',
      ].filter(Boolean);
      return {
        summary: parts.join(' · '),
        dateIso: ev.eventDateTime?.slice(0, 10) || '',
      };
    }
    case 'Creative': {
      const cr = d as CreativePresetDetails;
      const parts = [
        cr.mediumFormat ? `Format: ${cr.mediumFormat}` : '',
        cr.targetAudiencePlatform ? `Audience: ${cr.targetAudiencePlatform}` : '',
        cr.moodAestheticKeywords ? `Mood: ${cr.moodAestheticKeywords}` : '',
        cr.deliverableSpecsDimensions ? `Specs: ${cr.deliverableSpecsDimensions}` : '',
      ].filter(Boolean);
      return {
        summary: parts.join(' · '),
        dateIso: cr.hardPublishingDeadline?.slice(0, 10) || '',
      };
    }
    case 'Project': {
      const pr = d as ProjectPresetDetails;
      const parts = [
        pr.objectiveScopeSummary,
        pr.leadOwnerStakeholders ? `Owners: ${pr.leadOwnerStakeholders}` : '',
        pr.primarySuccessMetric ? `KPI: ${pr.primarySuccessMetric}` : '',
      ].filter(Boolean);
      return {
        summary: parts.join(' · '),
        dateIso: pr.targetLaunchDate?.slice(0, 10) || '',
      };
    }
    case 'Task': {
      const ts = d as TaskPresetDetails;
      const parts = [
        ts.blockingPrerequisiteNotes,
        ts.contextLocation ? `Context: ${ts.contextLocation}` : '',
        ts.estimatedTimeHours ? `Est: ${ts.estimatedTimeHours}h` : '',
      ].filter(Boolean);
      return {
        summary: parts.join(' · '),
        dateIso: ts.dueDateTime?.slice(0, 10) || '',
      };
    }
    case 'Other': {
      const ot = d as OtherPresetDetails;
      const parts = [
        ot.generalGoalPurpose,
        ot.customField1Value ? `${ot.customField1Label}: ${ot.customField1Value}` : '',
        ot.customField2Value ? `${ot.customField2Label}: ${ot.customField2Value}` : '',
        ot.freeformNotes,
      ].filter(Boolean);
      return {
        summary: parts.join(' · '),
        dateIso: ot.targetCompletionDate?.slice(0, 10) || '',
      };
    }
  }
}

export function convertProjectCategory(
  project: Project,
  targetCategory: ProjectCategory,
): Project {
  if (project.category === targetCategory) {
    return project;
  }

  const { summary, dateIso } = extractSummaryAndDate(project);
  const nextDetails = createDefaultPresetDetails(targetCategory);

  switch (targetCategory) {
    case 'Event': {
      const ev = nextDetails as EventPresetDetails;
      ev.eventDateTime = dateIso;
      ev.keyVendorsContacts = summary;
      break;
    }
    case 'Creative': {
      const cr = nextDetails as CreativePresetDetails;
      cr.hardPublishingDeadline = dateIso;
      cr.moodAestheticKeywords = summary;
      break;
    }
    case 'Project': {
      const pr = nextDetails as ProjectPresetDetails;
      pr.targetLaunchDate = dateIso;
      pr.objectiveScopeSummary = summary;
      break;
    }
    case 'Task': {
      const ts = nextDetails as TaskPresetDetails;
      ts.dueDateTime = dateIso;
      ts.blockingPrerequisiteNotes = summary;
      break;
    }
    case 'Other': {
      const ot = nextDetails as OtherPresetDetails;
      ot.targetCompletionDate = dateIso;
      ot.generalGoalPurpose = project.title;
      ot.freeformNotes = summary;
      break;
    }
  }

  return {
    ...project,
    category: targetCategory,
    presetDetails: nextDetails,
    updatedAt: new Date().toISOString(),
  };
}

export function duplicateProject(project: Project): Project {
  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 6);
  return {
    ...project,
    id: `proj-${Date.now()}-${suffix}`,
    title: `${project.title} (Copy)`,
    folderId: project.folderId ?? null,
    presetDetails: JSON.parse(JSON.stringify(project.presetDetails)) as PresetDetailsByCategory,
    budget: {
      enabled: project.budget.enabled,
      totalBudget: project.budget.totalBudget,
      items: project.budget.items.map((item, idx) => ({
        ...item,
        id: `b-copy-${Date.now()}-${idx}-${suffix}`,
      })),
    },
    supplies: {
      enabled: Boolean(project.supplies?.enabled),
      items: (project.supplies?.items || []).map((item, idx) => ({
        ...item,
        id: `sup-copy-${Date.now()}-${idx}-${suffix}`,
      })),
    },
    tasks: project.tasks.map((t, idx) => ({
      ...t,
      id: `task-copy-${Date.now()}-${idx}-${suffix}`,
      subtasks: t.subtasks?.map((s, sIdx) => ({
        ...s,
        id: `sub-copy-${Date.now()}-${idx}-${sIdx}-${suffix}`,
      })),
    })),
    notesContent: project.notesContent ?? '',
    links: project.links?.map((l, idx) => ({
      ...l,
      id: `link-copy-${Date.now()}-${idx}-${suffix}`,
    })),
    createdAt: now,
    updatedAt: now,
    lastRisks: undefined,
  };
}

export function createTemplateFromProject(
  project: Project,
  name: string,
  description?: string,
): import('../types/project').ProjectTemplate {
  const cleanedPreset = JSON.parse(JSON.stringify(project.presetDetails)) as Record<string, string>;
  // Clear instance-specific dates so reused templates start fresh
  for (const key of [
    'eventDateTime',
    'hardPublishingDeadline',
    'startDate',
    'targetLaunchDate',
    'dueDateTime',
    'targetCompletionDate',
  ]) {
    if (key in cleanedPreset) {
      cleanedPreset[key] = '';
    }
  }

  return {
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || `${project.title} Template`,
    description: description?.trim() || '',
    category: project.category,
    presetDetails: cleanedPreset as unknown as PresetDetailsByCategory,
    budgetEnabled: project.budget.enabled,
    totalBudget: project.budget.totalBudget,
    budgetItems: project.budget.items.map((i) => ({
      name: i.name,
      category: i.category,
      estimatedCost: i.estimatedCost,
    })),
    tasks: project.tasks.map((t) => ({
      title: t.title,
      priority: t.priority,
      estimatedTime: t.estimatedTime,
      notes: t.notes,
      subtasks: t.subtasks?.map((s) => s.title) ?? [],
    })),
    notesContent: project.notesContent ?? '',
    links: project.links?.map((l) => ({ ...l })) ?? [],
    suppliesEnabled: Boolean(project.supplies?.enabled),
    suppliesItems: (project.supplies?.items || []).map((i) => ({
      name: i.name,
      quantity: i.quantity,
      category: i.category,
      notes: i.notes,
      estimatedCost: i.estimatedCost,
    })),
    createdAt: new Date().toISOString(),
  };
}

export function createProjectFromTemplate(
  template: import('../types/project').ProjectTemplate,
  titleOverride?: string,
  folderId?: string | null,
): Project {
  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 6);
  return {
    id: `proj-${Date.now()}-${suffix}`,
    title: titleOverride?.trim() || template.name,
    category: template.category,
    status: 'Planning',
    folderId: folderId ?? null,
    presetDetails: JSON.parse(JSON.stringify(template.presetDetails)) as PresetDetailsByCategory,
    budget: {
      enabled: template.budgetEnabled,
      totalBudget: template.totalBudget,
      items: template.budgetItems.map((i, idx) => ({
        id: `b-tpl-${Date.now()}-${idx}-${suffix}`,
        name: i.name,
        category: i.category,
        estimatedCost: i.estimatedCost,
        actualCost: 0,
        paid: false,
      })),
    },
    supplies: {
      enabled: Boolean(template.suppliesEnabled),
      items: (template.suppliesItems || []).map((i, idx) => ({
        id: `sup-tpl-${Date.now()}-${idx}-${suffix}`,
        name: i.name,
        quantity: i.quantity,
        category: i.category,
        status: 'needed' as const,
        notes: i.notes,
        estimatedCost: i.estimatedCost,
      })),
    },
    tasks: template.tasks.map((t, idx) => ({
      id: `task-tpl-${Date.now()}-${idx}-${suffix}`,
      title: t.title,
      dueDate: '',
      priority: t.priority,
      estimatedTime: t.estimatedTime,
      notes: t.notes,
      status: 'todo',
      createdAt: now,
      subtasks: t.subtasks?.map((stTitle, sIdx) => ({
        id: `sub-tpl-${Date.now()}-${idx}-${sIdx}-${suffix}`,
        title: stTitle,
        done: false,
      })),
    })),
    notesContent: template.notesContent ?? '',
    links: template.links?.map((l, idx) => ({
      ...l,
      id: `link-tpl-${Date.now()}-${idx}-${suffix}`,
    })),
    createdAt: now,
    updatedAt: now,
  };
}

export const BUILTIN_TEMPLATES: import('../types/project').ProjectTemplate[] = [
  {
    id: 'builtin-event-workshop',
    name: 'Live Workshop / Meetup',
    description: 'Venue setup, vendor check-ins, attendee comms, and day-of checklist.',
    category: 'Event',
    presetDetails: {
      eventDateTime: '',
      venueLocation: '',
      estimatedGuestCount: '50',
      themeDressCode: 'Smart Casual',
      keyVendorsContacts: '',
    },
    budgetEnabled: true,
    totalBudget: 3500,
    budgetItems: [
      { name: 'Venue Rental', category: 'Venue', estimatedCost: 1500 },
      { name: 'Refreshments & Catering', category: 'Catering', estimatedCost: 1200 },
      { name: 'AV & Recording', category: 'AV & Tech', estimatedCost: 500 },
      { name: 'Signage & Print', category: 'Print', estimatedCost: 300 },
    ],
    tasks: [
      {
        title: 'Confirm venue booking and AV specs',
        priority: 'High',
        estimatedTime: '1h',
        notes: 'Verify Wi-Fi speed, seating layout, and load-in access.',
        subtasks: ['Sign venue agreement', 'Confirm mic/projector count', 'Get parking details'],
      },
      {
        title: 'Publish registration page and open RSVPs',
        priority: 'High',
        estimatedTime: '45m',
        notes: 'Collect dietary preferences.',
      },
      {
        title: 'Finalize catering headcount',
        priority: 'Medium',
        estimatedTime: '30m',
        notes: 'Send final count 5 days before event.',
      },
      {
        title: 'Send 48-hour attendee reminder email',
        priority: 'Low',
        estimatedTime: '20m',
        notes: 'Include map, arrival time, and contact phone.',
      },
    ],
    notesContent: '## Day-of Checklist Notes\n- Arrive 90 mins early for load-in\n- Test slides & microphones before doors open',
    links: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    isBuiltIn: true,
  },
  {
    id: 'builtin-creative-video',
    name: 'Video / Content Release',
    description: 'End-to-end scripting, shoot prep, editing, and publishing pipeline.',
    category: 'Creative',
    presetDetails: {
      mediumFormat: 'Video (YouTube + Short Cutdowns)',
      targetAudiencePlatform: 'YouTube & Social',
      moodAestheticKeywords: 'Crisp, clean lighting, energetic pacing',
      deliverableSpecsDimensions: '4K 16:9 Master + 9:16 vertical clips',
      hardPublishingDeadline: '',
    },
    budgetEnabled: false,
    totalBudget: 0,
    budgetItems: [],
    tasks: [
      {
        title: 'Outline hook, key beats, and call-to-action',
        priority: 'High',
        estimatedTime: '1.5h',
        notes: 'Draft 3 alternative opening hooks.',
        subtasks: ['Write 3 title candidates', 'Draft opening 15 seconds', 'Sketch visual B-roll list'],
      },
      {
        title: 'Record A-roll and capture B-roll inserts',
        priority: 'High',
        estimatedTime: '3h',
        notes: 'Check audio levels and white balance.',
      },
      {
        title: 'Edit rough cut, add sound mix & captions',
        priority: 'Medium',
        estimatedTime: '3h',
        notes: 'Export master and 2 vertical teaser clips.',
      },
      {
        title: 'Design thumbnail and schedule publish',
        priority: 'Medium',
        estimatedTime: '45m',
        notes: 'Write SEO description and chapters.',
      },
    ],
    notesContent: '',
    links: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    isBuiltIn: true,
  },
  {
    id: 'builtin-project-sprint',
    name: '2-Week Feature Sprint',
    description: 'Scope, build, QA, and launch checklist for product or client deliverables.',
    category: 'Project',
    presetDetails: {
      objectiveScopeSummary: '',
      startDate: '',
      targetLaunchDate: '',
      leadOwnerStakeholders: '',
      primarySuccessMetric: '',
      riskLevel: 'Medium',
    },
    budgetEnabled: false,
    totalBudget: 0,
    budgetItems: [],
    tasks: [
      {
        title: 'Lock scope, acceptance criteria, and edge cases',
        priority: 'Urgent',
        estimatedTime: '1h',
        notes: 'Align with stakeholders before kickoff.',
      },
      {
        title: 'Complete core implementation & unit checks',
        priority: 'High',
        estimatedTime: '6h',
        notes: '',
        subtasks: ['Build main flow', 'Handle empty/error states', 'Review responsive layout'],
      },
      {
        title: 'Run QA walkthrough and fix blockers',
        priority: 'High',
        estimatedTime: '2h',
        notes: 'Verify desktop & mobile.',
      },
      {
        title: 'Deploy, publish release notes, and monitor',
        priority: 'Medium',
        estimatedTime: '45m',
        notes: '',
      },
    ],
    notesContent: '',
    links: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    isBuiltIn: true,
  },
];
