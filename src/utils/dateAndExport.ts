import type {
  CreativePresetDetails,
  EventPresetDetails,
  OtherPresetDetails,
  Project,
  ProjectPresetDetails,
  TaskPriority,
  TaskPresetDetails,
} from '../types/project';

/** Returns local YYYY-MM-DD for a Date (defaults to today). */
export function toLocalDateIso(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Shifts a YYYY-MM-DD string (or today) by deltaDays. */
export function addDaysIso(baseIso: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(baseIso);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateIso(date);
}

/** Extracts leading YYYY-MM-DD from any date or datetime string if present. */
export function extractDateIso(raw?: string | null): string | null {
  if (!raw) return null;
  const match = /(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  return match ? match[1] : null;
}

/** Gets the primary project milestone/deadline date as YYYY-MM-DD, if set. */
export function getProjectTargetDateIso(project: Project): string | null {
  const d = project.presetDetails;
  switch (project.category) {
    case 'Event':
      return extractDateIso((d as EventPresetDetails).eventDateTime);
    case 'Creative':
      return extractDateIso((d as CreativePresetDetails).hardPublishingDeadline);
    case 'Project':
      return extractDateIso((d as ProjectPresetDetails).targetLaunchDate);
    case 'Task':
      return extractDateIso((d as TaskPresetDetails).dueDateTime);
    case 'Other':
      return extractDateIso((d as OtherPresetDetails).targetCompletionDate);
  }
}

export function isOverdue(dateIso: string | null, todayIso = toLocalDateIso()): boolean {
  return Boolean(dateIso && dateIso < todayIso);
}

export function isDueToday(dateIso: string | null, todayIso = toLocalDateIso()): boolean {
  return Boolean(dateIso && dateIso === todayIso);
}

export function isDueWithinDays(
  dateIso: string | null,
  days: number,
  todayIso = toLocalDateIso(),
): boolean {
  if (!dateIso) return false;
  const limit = addDaysIso(todayIso, days);
  return dateIso >= todayIso && dateIso <= limit;
}

export function formatShortDate(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!match) return dateIso;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatRelativeDue(dateIso: string, todayIso = toLocalDateIso()): string {
  if (!dateIso) return 'No date';
  if (dateIso === todayIso) return 'Today';
  if (dateIso === addDaysIso(todayIso, 1)) return 'Tomorrow';
  if (dateIso === addDaysIso(todayIso, -1)) return 'Yesterday';
  return formatShortDate(dateIso);
}

export const PRIORITY_RANK: Record<TaskPriority, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

/** Validates and normalizes user-entered URLs to prevent javascript: or invalid schemes. */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcsDate(dateIso: string): string {
  return dateIso.replace(/-/g, '');
}

function toIcsNextDay(dateIso: string): string {
  return toIcsDate(addDaysIso(dateIso, 1));
}

function buildIcsEventBlock(opts: {
  uid: string;
  summary: string;
  description: string;
  dateIso: string;
  categories: string;
  location?: string;
}): string {
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VEVENT',
    `UID:${opts.uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${toIcsDate(opts.dateIso)}`,
    `DTEND;VALUE=DATE:${toIcsNextDay(opts.dateIso)}`,
    `SUMMARY:${escapeIcsText(opts.summary)}`,
    `DESCRIPTION:${escapeIcsText(opts.description)}`,
    `CATEGORIES:${escapeIcsText(opts.categories)}`,
  ];
  if (opts.location) {
    lines.push(`LOCATION:${escapeIcsText(opts.location)}`);
  }
  lines.push('END:VEVENT');
  return lines.join('\r\n');
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/** Generates and downloads an RFC 5545 .ics calendar file for one or more projects. */
export function exportProjectsToIcs(projects: Project[], fileLabel = 'seamless-schedule'): number {
  const events: string[] = [];

  for (const project of projects) {
    if (project.status === 'Completed') continue;

    const targetIso = getProjectTargetDateIso(project);
    const location =
      project.category === 'Event'
        ? (project.presetDetails as EventPresetDetails).venueLocation || undefined
        : undefined;

    if (targetIso) {
      events.push(
        buildIcsEventBlock({
          uid: `seamless-proj-${project.id}@local`,
          summary: `[${project.category}] ${project.title}`,
          description: `Status: ${project.status}\nTasks: ${project.tasks.filter((t) => t.status === 'done').length}/${project.tasks.length} complete`,
          dateIso: targetIso,
          categories: project.category,
          location,
        }),
      );
    }

    for (const task of project.tasks) {
      if (task.status === 'done') continue;
      const taskIso = extractDateIso(task.dueDate);
      if (!taskIso) continue;
      const subtaskSummary =
        task.subtasks && task.subtasks.length > 0
          ? `\nSubtasks:\n${task.subtasks.map((s) => `${s.done ? '[x]' : '[ ]'} ${s.title}`).join('\n')}`
          : '';
      events.push(
        buildIcsEventBlock({
          uid: `seamless-task-${task.id}@local`,
          summary: `${task.title} (${project.title})`,
          description: `Priority: ${task.priority}${task.estimatedTime ? ` | Est: ${task.estimatedTime}` : ''}${task.notes ? `\n${task.notes}` : ''}${subtaskSummary}`,
          dateIso: taskIso,
          categories: `${project.category},${task.priority}`,
        }),
      );
    }
  }

  if (events.length === 0) {
    return 0;
  }

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//seamless//Project Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(fileLabel)}`,
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const safeSlug = fileLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'seamless-schedule';
  triggerFileDownload(`${safeSlug}.ics`, ics, 'text/calendar;charset=utf-8');
  return events.length;
}

/** Builds a clean Markdown summary of a project for sharing in Slack, Notion, or email. */
export function formatProjectMarkdownSummary(project: Project): string {
  const doneCount = project.tasks.filter((t) => t.status === 'done').length;
  const totalCount = project.tasks.length;
  const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);
  const targetIso = getProjectTargetDateIso(project);

  const lines: string[] = [
    `# ${project.title}`,
    `**Category:** ${project.category} | **Status:** ${project.status} | **Progress:** ${doneCount}/${totalCount} (${pct}%)${targetIso ? ` | **Target:** ${targetIso}` : ''}`,
    '',
  ];

  // Preset details
  lines.push('## Details');
  for (const [k, v] of Object.entries(project.presetDetails as unknown as Record<string, string>)) {
    if (!v || !String(v).trim()) continue;
    const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
    lines.push(`- **${label}:** ${v}`);
  }
  lines.push('');

  // Budget
  if (project.budget.enabled) {
    const spent = project.budget.items.reduce((s, i) => s + (Number(i.actualCost) || 0), 0);
    const est = project.budget.items.reduce((s, i) => s + (Number(i.estimatedCost) || 0), 0);
    lines.push('## Budget');
    lines.push(
      `Total Budget: $${project.budget.totalBudget.toLocaleString()} | Estimated: $${est.toLocaleString()} | Spent: $${spent.toLocaleString()}`,
    );
    for (const item of project.budget.items) {
      lines.push(
        `- ${item.name} (${item.category}) — Est $${item.estimatedCost.toLocaleString()} / Actual $${item.actualCost.toLocaleString()} [${item.paid ? 'Paid' : 'Unpaid'}]`,
      );
    }
    lines.push('');
  }

  // Active Tasks
  const active = project.tasks.filter((t) => t.status !== 'done');
  const completed = project.tasks.filter((t) => t.status === 'done');
  lines.push(`## Active Tasks (${active.length})`);
  if (active.length === 0) {
    lines.push('_No active tasks remaining._');
  } else {
    for (const t of active) {
      const meta = [t.priority, t.dueDate || null, t.estimatedTime || null].filter(Boolean).join(' · ');
      lines.push(`- [ ] **${t.title}** (${meta})`);
      if (t.subtasks && t.subtasks.length > 0) {
        for (const s of t.subtasks) {
          lines.push(`  - [${s.done ? 'x' : ' '}] ${s.title}`);
        }
      }
    }
  }
  lines.push('');

  if (completed.length > 0) {
    lines.push(`## Completed Tasks (${completed.length})`);
    for (const t of completed) {
      lines.push(`- [x] ${t.title}`);
    }
    lines.push('');
  }

  if (project.notesContent?.trim()) {
    lines.push('## Notes');
    lines.push(project.notesContent.trim());
    lines.push('');
  }

  if (project.links && project.links.length > 0) {
    lines.push('## Links & Resources');
    for (const link of project.links) {
      lines.push(`- [${link.label}](${link.url}) (${link.tag})`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
