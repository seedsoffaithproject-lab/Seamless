import type {
  CoachMiniRubric,
  CoachMiniRubricCriterion,
  CoachStep,
  CoachStepInput,
  CoachStepInputType,
} from '../types/project';

function makeInputId(seed: string): string {
  return `cin-${seed}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyStepInput(
  type: CoachStepInputType,
  label: string,
  options?: {
    id?: string;
    prompt?: string;
    example?: string;
    columns?: string[];
    checklistItemIndex?: number;
    miniRubric?: CoachMiniRubric;
  },
): CoachStepInput {
  const id = options?.id || makeInputId(type);
  const base: CoachStepInput = {
    id,
    type,
    label: label.trim() || defaultLabelForType(type),
    prompt: options?.prompt?.trim() || undefined,
    example: options?.example?.trim() || undefined,
    ...(typeof options?.checklistItemIndex === 'number'
      ? { checklistItemIndex: options.checklistItemIndex }
      : {}),
    ...(options?.miniRubric ? { miniRubric: options.miniRubric } : {}),
  };

  if (type === 'table') {
    const columns =
      options?.columns && options.columns.length > 0
        ? options.columns.slice(0, 6).map((c) => c.trim() || 'Column')
        : ['Item', 'Owner', 'Notes', 'Status'];
    return {
      ...base,
      tableValue: {
        columns,
        rows: [columns.map(() => ''), columns.map(() => '')],
      },
    };
  }

  if (type === 'image') {
    return {
      ...base,
      imageValue: { dataUrl: '', caption: '' },
    };
  }

  if (type === 'link') {
    return {
      ...base,
      linkUrl: '',
      linkLabel: '',
    };
  }

  if (type === 'checklist') {
    return {
      ...base,
      checklistValue: [{ id: makeInputId('item'), text: '', done: false }],
    };
  }

  return {
    ...base,
    textValue: '',
  };
}

export function defaultLabelForType(type: CoachStepInputType): string {
  switch (type) {
    case 'table':
      return 'Structured Table';
    case 'image':
      return 'Visual / Image Upload';
    case 'link':
      return 'Reference Link';
    case 'checklist':
      return 'Deliverable List';
    default:
      return 'Written Section';
  }
}

export function buildMiniRubricFromLabels(
  labels: Array<{ label: string; tip?: string }>,
  idPrefix: string,
): CoachMiniRubric {
  const criteria: CoachMiniRubricCriterion[] = labels.slice(0, 3).map((item, idx) => ({
    id: `${idPrefix}-mr-${idx}`,
    label: item.label.trim(),
    met: false,
    ...(item.tip ? { tip: item.tip.trim() } : {}),
  }));
  return {
    criteria,
    score: 0,
    mode: 'self',
  };
}

export function computeMiniRubricScore(rubric: CoachMiniRubric): number {
  if (rubric.criteria.length === 0) return 0;
  const metCount = rubric.criteria.filter((c) => c.met).length;
  return Math.round((metCount / rubric.criteria.length) * 100);
}

/**
 * Produces 3 crisp, task-specific criteria for an individual input card's mini rubric.
 */
export function inferMiniRubricForInput(input: CoachStepInput): CoachMiniRubric {
  if (input.miniRubric && input.miniRubric.criteria.length > 0) {
    return input.miniRubric;
  }

  const labelLower = `${input.label} ${input.prompt ?? ''}`.toLowerCase();
  let specs: Array<{ label: string; tip?: string }>;

  if (/\b(objective|mission|1-sentence|goal statement)\b/.test(labelLower)) {
    specs = [
      { label: 'Clear, focused 1–2 sentence goal', tip: 'Anyone reading it should grasp the outcome in 5 seconds.' },
      { label: 'Names the target audience or beneficiary', tip: 'Specify who benefits or what changes.' },
      { label: 'Free of vague filler or jargon', tip: 'Replace broad words with concrete intent.' },
    ];
  } else if (/\b(measurable|outcome|kpi|metric|success criteria|win metric)\b/.test(labelLower)) {
    specs = [
      { label: 'Includes specific numbers or targets', tip: 'E.g. "$1,000/mo", "50 RSVPs", "40% faster".' },
      { label: 'Sets a clear timeframe or deadline', tip: 'Define when the outcome will be measured.' },
      { label: 'Directly proves the objective succeeded', tip: 'Avoid vanity metrics that do not reflect real progress.' },
    ];
  } else if (/\b(non-goal|out of scope|exclude|park)\b/.test(labelLower)) {
    specs = [
      { label: 'Names at least 2 specific exclusions', tip: 'List concrete things you will NOT build or do now.' },
      { label: 'Prevents likely scope creep', tip: 'Call out tempting distractions that slow delivery.' },
      { label: 'States why each item is deferred', tip: 'Helps teammates agree quickly on priorities.' },
    ];
  } else if (/\b(budget|cost|expense|quote|pricing|spend|financial)\b/.test(labelLower)) {
    specs = [
      { label: 'Covers all major cost categories', tip: 'Include tools, vendors, materials, and fees.' },
      { label: 'Uses realistic estimates or actual quotes', tip: 'Avoid blank or guessed zero-dollar rows.' },
      { label: 'Includes contingency or status column', tip: 'Keep a 10–15% buffer for surprises.' },
    ];
  } else if (/\b(run-of-show|run of show|schedule|timeline|agenda|itinerary)\b/.test(labelLower)) {
    specs = [
      { label: 'Time blocks run sequentially with no gaps', tip: 'Include start and end times for each segment.' },
      { label: 'Every block names a clear owner', tip: 'No orphaned activities on launch or event day.' },
      { label: 'Includes buffer time for transitions', tip: 'Add 5–10 minutes before major handoffs.' },
    ];
  } else if (/\b(vendor|supplier|contact|speaker|helper|roster|stakeholder|team|guest)\b/.test(labelLower)) {
    specs = [
      { label: 'Every critical role or person is listed', tip: 'Include owners, approvers, and key contacts.' },
      { label: 'Contact details or reachability included', tip: 'Add email, phone, or handle for quick follow-up.' },
      { label: 'Confirmation status is up to date', tip: 'Flag anyone pending or needing a backup.' },
    ];
  } else if (/\b(invite|invitation|email|message|announcement|thank-you|recap)\b/.test(labelLower)) {
    specs = [
      { label: 'Clear subject or opening hook', tip: 'Lead immediately with why this matters.' },
      { label: 'Includes all essential details (who/when/where)', tip: 'Leave zero guesswork for the reader.' },
      { label: 'Ends with one specific call to action', tip: 'Make the next step obvious (RSVP, reply, review).' },
    ];
  } else if (/\b(risk|pitfall|backup|contingency|blocker)\b/.test(labelLower)) {
    specs = [
      { label: 'Identifies realistic high-impact risks', tip: 'Prioritize what could genuinely stall progress.' },
      { label: 'Pairs each risk with a concrete mitigation', tip: 'Write the fallback action, not just the worry.' },
      { label: 'Clarifies trigger or owner if it happens', tip: 'Know who acts and when.' },
    ];
  } else if (input.type === 'table') {
    specs = [
      { label: 'Column headers match what is being tracked', tip: 'Rename headers so each column is unambiguous.' },
      { label: 'Contains at least 2 complete rows', tip: 'Fill key columns instead of leaving blanks.' },
      { label: 'Statuses, numbers, or owners are specific', tip: 'Ready to scan and act on quickly.' },
    ];
  } else if (input.type === 'image') {
    specs = [
      { label: 'Image is uploaded and clearly legible', tip: 'High enough resolution to judge details.' },
      { label: 'Directly reflects this step’s goal', tip: 'Shows the layout, mood, or artifact needed.' },
      { label: 'Caption explains what to notice or decide', tip: 'Call out colors, structure, or open questions.' },
    ];
  } else if (input.type === 'link') {
    specs = [
      { label: 'Valid, working URL pasted', tip: 'Double-check permissions so collaborators can open it.' },
      { label: 'Descriptive label explains the resource', tip: 'Avoid raw "link" or "doc" labels.' },
      { label: 'Directly supports completing this task', tip: 'Points to the canonical current draft.' },
    ];
  } else if (input.type === 'checklist') {
    specs = [
      { label: 'Items are specific and action-oriented', tip: 'Start each line with a clear verb or noun.' },
      { label: 'No critical items or details missed', tip: 'Cover everything needed to feel confident.' },
      { label: 'Completed items are checked off accurately', tip: 'Reflects real current progress.' },
    ];
  } else {
    specs = [
      { label: 'Directly answers what this task asks for', tip: 'Stay focused on this assignment’s exact deliverable.' },
      { label: 'Includes concrete details or numbers', tip: 'Replace vague notes with specifics.' },
      { label: 'Clear enough to share or act on right away', tip: 'Concise structure someone else could follow.' },
    ];
  }

  return buildMiniRubricFromLabels(specs, input.id);
}

function pickTableColumnsForText(corpus: string): {
  columns: string[];
  prompt: string;
} {
  if (/\b(budget|cost|expense|quote|pricing|spend|financial)\b/.test(corpus)) {
    return {
      columns: ['Item / Vendor', 'Estimated Cost', 'Actual', 'Status'],
      prompt: 'List quotes, line items, cost estimates, and payment status.',
    };
  }
  if (/\b(run-of-show|run of show|schedule|timeline|agenda|itinerary|time slot)\b/.test(corpus)) {
    return {
      columns: ['Time', 'Activity', 'Owner', 'Notes'],
      prompt: 'Map each time block, activity, and responsible owner.',
    };
  }
  if (/\b(vendor|supplier|contact|speaker|helper|roster|stakeholder|team|guest list)\b/.test(corpus)) {
    return {
      columns: ['Name / Role', 'Organization / Area', 'Contact', 'Status'],
      prompt: 'Record key people, contacts, and confirmation status.',
    };
  }
  if (/\b(compar|option|pros|cons|matrix|rubric|evaluat|trade-?off)\b/.test(corpus)) {
    return {
      columns: ['Option', 'Pros', 'Cons', 'Decision'],
      prompt: 'Compare your options side by side to choose confidently.',
    };
  }
  if (/\b(metric|kpi|outcome|target)\b/.test(corpus)) {
    return {
      columns: ['Metric / Outcome', 'Target', 'Timeframe', 'How Measured'],
      prompt: 'Track measurable targets and how you will verify them.',
    };
  }
  return {
    columns: ['Item', 'Owner', 'Due / Target', 'Notes'],
    prompt: 'Organize rows and columns for this assignment.',
  };
}

function toTitleLabel(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(
      /^(write|draft|create|build|pick|list|set|define|clarify|confirm|lock|send|add|prepare|plan|note|capture|record|test|review|share|finalize|schedule|map|verify|gather|collect|check|identify|outline|choose|select|assign|research|compare)\s+(a|an|the|your|clear|simple|quick|explicit|1-2|1–2|2-3|2–3|key|initial|short|brief|basic)?\s*/i,
      '',
    )
    .trim();

  const source = cleaned.length >= 4 ? cleaned : raw.trim().replace(/[.!?]+$/, '');
  const capped = source.length > 48 ? `${source.slice(0, 45).trim()}…` : source;
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

/**
 * Generates a dedicated interactive input card (with tailored type, prompt,
 * and mini rubric) for a single Action Checklist assignment.
 */
export function inferInputForChecklistItem(
  itemText: string,
  idx: number,
  step: CoachStep,
): CoachStepInput {
  const text = itemText.trim();
  const lower = text.toLowerCase();
  const id = `${step.id}-chk-in-${idx}`;

  let label = toTitleLabel(text);
  let type: CoachStepInputType = 'text';
  let prompt = `Complete this assignment: ${text}`;
  let columns: string[] | undefined;

  // Smart friendly labels for classic planning items
  if (/\b(objective statement|1-sentence goal|one-sentence goal|mission statement|goal statement)\b/.test(lower)) {
    label = 'Objective Statement';
    type = 'text';
    prompt = 'Write a clear, concise statement of what this step or project aims to achieve.';
  } else if (/\b(measurable outcomes?|success criteria|win metric|kpi|metrics?)\b/.test(lower)) {
    label = 'Measurable Outcomes';
    type = 'text';
    prompt = 'Pick 1–2 concrete numbers, milestones, or results that prove success.';
  } else if (/\b(non-goals?|out of scope|out-of-scope)\b/.test(lower)) {
    label = 'Non-Goals (Out of Scope)';
    type = 'text';
    prompt = 'List what you are intentionally leaving out for now to keep focus tight.';
  } else if (/\b(image|photo|moodboard|mood board|mockup|wireframe|sketch|logo|banner|poster|flyer|cover art|visual|screenshot|thumbnail|diagram|artwork)\b/.test(lower)) {
    type = 'image';
    prompt = `Upload your visual, sketch, or reference image for: ${text}`;
  } else if (/\b(platform link|join link|zoom|repo|github|figma|google doc|form link|rsvp link|url|website|landing page|recording)\b/.test(lower)) {
    type = 'link';
    prompt = `Paste the working link and title for: ${text}`;
  } else if (
    /\b(table|spreadsheet|matrix|budget|quote|run-of-show|run of show|schedule|timeline|agenda|itinerary|contact list|vendor|supplier|roster|guest list|compar|rubric|sheet|tracker|breakdown|cost|expense|max spend)\b/.test(
      lower,
    )
  ) {
    type = 'table';
    const spec = pickTableColumnsForText(lower);
    columns = spec.columns;
    prompt = spec.prompt;
  } else if (/\b(checklist|packing list|shopping list|supplies list|materials list|questions list|ideas list|lessons)\b/.test(lower)) {
    type = 'checklist';
    prompt = `List each item you need for: ${text}`;
  }

  const input = createEmptyStepInput(type, label, {
    id,
    prompt,
    columns,
    checklistItemIndex: idx,
  });
  input.miniRubric = inferMiniRubricForInput(input);
  return input;
}

/**
 * Legacy helper kept for fallback callers (returns 1-to-1 inputs for all checklist items).
 */
export function inferStepInputs(step: CoachStep): CoachStepInput[] {
  if (Array.isArray(step.checklist) && step.checklist.length > 0) {
    return step.checklist.map((item, idx) => inferInputForChecklistItem(item, idx, step));
  }

  const fallback = createEmptyStepInput('text', 'Step Draft & Deliverable', {
    id: `${step.id}-in-work`,
    prompt: 'Capture what you created or decided to complete this step.',
  });
  fallback.miniRubric = inferMiniRubricForInput(fallback);
  return [fallback];
}

function tokenizeForMatch(text: string): Set<string> {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'your', 'this', 'that', 'from', 'into',
    'clear', 'simple', 'list', 'write', 'draft', 'pick', 'set', 'add',
    'create', 'build', 'make', 'step', 'item', 'section', 'written',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w)),
  );
}

function doesInputMatchChecklistItem(input: CoachStepInput, itemText: string, idx: number): boolean {
  if (typeof input.checklistItemIndex === 'number') {
    return input.checklistItemIndex === idx;
  }
  const inputTokens = tokenizeForMatch(input.label);
  const itemTokens = tokenizeForMatch(itemText);
  if (inputTokens.size === 0 || itemTokens.size === 0) return false;
  let overlap = 0;
  inputTokens.forEach((tok) => {
    if (itemTokens.has(tok)) overlap += 1;
  });
  return overlap >= 1 && overlap >= Math.min(inputTokens.size, itemTokens.size) * 0.5;
}

/**
 * Returns one interactive input card per Action Checklist assignment while
 * preserving 100% of any existing saved user inputs and respecting dismissed items.
 */
export function getEffectiveStepInputs(step: CoachStep): CoachStepInput[] {
  const dismissed = new Set(step.dismissedChecklistIndices ?? []);
  const existing = Array.isArray(step.inputs) ? step.inputs : [];

  if (!Array.isArray(step.checklist) || step.checklist.length === 0) {
    if (existing.length > 0) return existing;
    return Array.isArray(step.inputs) ? [] : inferStepInputs(step);
  }

  const claimedInputIds = new Set<string>();
  const ordered: CoachStepInput[] = [];

  step.checklist.forEach((itemText, idx) => {
    if (dismissed.has(idx)) return;

    const match = existing.find(
      (inp) => !claimedInputIds.has(inp.id) && doesInputMatchChecklistItem(inp, itemText, idx),
    );
    if (match) {
      claimedInputIds.add(match.id);
      ordered.push(
        typeof match.checklistItemIndex === 'number'
          ? match
          : { ...match, checklistItemIndex: idx },
      );
    } else {
      ordered.push(inferInputForChecklistItem(itemText, idx, step));
    }
  });

  // Preserve any extra custom / manually added inputs at the end
  for (const inp of existing) {
    if (!claimedInputIds.has(inp.id)) {
      ordered.push(inp);
    }
  }

  return ordered;
}

function shortGoal(goal: string): string {
  const cleaned = goal.trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return 'your project';
  return cleaned.length > 52 ? `${cleaned.slice(0, 49).trim()}...` : cleaned;
}

/**
 * Generates goal-aware concrete examples for a coaching step when none were
 * returned by the AI (e.g., offline playbooks, guided wizard, or older saved sessions).
 */
export function inferStepExamples(step: CoachStep, goal: string): string[] {
  const g = shortGoal(goal);
  const corpus = [step.title, step.summary, ...(step.checklist || [])]
    .join(' ')
    .toLowerCase();

  if (/\b(objective statement|1-sentence goal|one-sentence goal|mission|purpose|clarify)\b/.test(corpus)) {
    return [
      `Objective statement: "Successfully deliver ${g} on schedule by aligning core stakeholders, completing key milestones, and hitting our primary outcome."`,
      `Measurable outcomes: "Hit 100% of core milestones within 30 days and achieve our target metric for ${g}."`,
      `Non-goal example: "Skip secondary polish or optional add-ons until the core version of ${g} is complete and tested."`,
    ];
  }
  if (/\b(budget|cost|expense|quote|pricing|spend)\b/.test(corpus)) {
    return [
      `Line item example: "Core materials / tools — Est: $350 | Actual: $320 | Status: Paid (keep a 10–15% contingency row)."`,
      `Tip: Compare at least 2 quotes side by side for any single cost over 20% of your total budget.`,
    ];
  }
  if (/\b(run-of-show|run of show|schedule|timeline|agenda|itinerary)\b/.test(corpus)) {
    return [
      `Row example: "09:00–09:15 | Welcome & check-in | Lead Host | Test audio & share quick agenda link."`,
      `Add a 10-minute buffer block before every major transition so small delays don't ripple forward.`,
    ];
  }
  if (/\b(vendor|supplier|contact|helper|stakeholder|team|roster|guest)\b/.test(corpus)) {
    return [
      `Row example: "Alex Rivera | Setup Lead | alex@example.com | Confirmed — arriving 45 min early."`,
      `Record backup contacts for any critical role or supplier so you are never stuck waiting on one person.`,
    ];
  }
  if (/\b(invite|invitation|email|announcement|message|thank-you|recap)\b/.test(corpus)) {
    return [
      `Subject: "Quick update on ${g} — dates, details & next step"`,
      `Opening line: "We're excited to share the plan for ${g}. Here's what to expect, when it happens, and how to RSVP by Friday."`,
    ];
  }
  if (/\b(moodboard|mood board|mockup|wireframe|sketch|logo|banner|poster|visual|artwork|design)\b/.test(corpus)) {
    return [
      `Upload 1 clear reference image or rough sketch showing layout, color direction, and key focal point for ${g}.`,
      `Add a caption noting 2–3 adjectives (e.g., "clean, warm, high-contrast") so feedback stays specific.`,
    ];
  }
  if (/\b(measurable|kpi|metrics?|success criteria|definition of done)\b/.test(corpus)) {
    return [
      `Outcome example: "Complete ${g} with 100% of core checklist items verified and gather feedback from at least 5 people within 7 days."`,
      `Pair one output metric (what you ship) with one outcome metric (the impact it creates).`,
    ];
  }
  if (/\b(review|test|feedback|retro|lessons|follow-up)\b/.test(corpus)) {
    return [
      `Lessons note: "What went smoothly: early check-in saved time. What to improve next time: lock final details 48 hours sooner."`,
      `Ask one specific question when collecting feedback (e.g., "What was the single most confusing or helpful part?").`,
    ];
  }

  return [
    `Strong finish for "${step.title}": produce one concrete artifact for ${g} (even a rough v1) and record the main decision you made.`,
    `If you feel stuck, timebox a 15-minute rough draft first—refining a starter version is much faster than aiming for perfection upfront.`,
  ];
}

export function getEffectiveStepExamples(step: CoachStep, goal: string): string[] {
  if (Array.isArray(step.examples) && step.examples.length > 0) {
    return step.examples;
  }
  return inferStepExamples(step, goal);
}

/**
 * Provides a concrete starter example for an individual step input section
 * when the AI didn't supply one (or for offline/existing sessions).
 */
export function inferInputExample(
  input: CoachStepInput,
  step: CoachStep,
  goal: string,
): string {
  if (input.example?.trim()) return input.example.trim();
  const g = shortGoal(goal);
  const labelLower = input.label.toLowerCase();

  if (input.type === 'table' && input.tableValue) {
    const cols = input.tableValue.columns;
    const sampleCells = cols.map((col, idx) => {
      const c = col.toLowerCase();
      if (c.includes('time')) return '09:00 AM';
      if (c.includes('cost') || c.includes('budget') || c.includes('est') || c.includes('actual')) return '$250';
      if (c.includes('status')) return 'Confirmed';
      if (c.includes('owner') || c.includes('role') || c.includes('lead')) return 'Alex';
      if (c.includes('contact') || c.includes('email')) return 'alex@example.com';
      if (c.includes('due') || c.includes('date') || c.includes('target')) return 'Next Fri';
      if (c.includes('pros')) return 'Fast to launch, low cost';
      if (c.includes('cons')) return 'Fewer customization options';
      if (c.includes('decision')) return 'Shortlist';
      if (c.includes('activity')) return `Kickoff for ${g}`;
      if (c.includes('measured')) return 'Monthly dashboard check';
      if (idx === 0) return `Core item for ${g}`;
      return 'Add detail here';
    });
    return sampleCells.join(' | ');
  }

  if (input.type === 'image') {
    return `Example: Upload a quick sketch, screenshot, moodboard collage, or photo showing the look/layout you want for ${g}, then note what you like or want changed in the caption.`;
  }

  if (input.type === 'link') {
    return `Example label: "${g} Working Draft" — URL: https://docs.google.com/... or Figma / GitHub link`;
  }

  if (input.type === 'checklist') {
    return `Example items:\n- Draft v1 for ${g}\n- Share with one reviewer for quick feedback\n- Finalize and mark task done`;
  }

  if (labelLower.includes('objective')) {
    return `Deliver ${g} by setting clear scope, hitting key milestones on schedule, and achieving a measurable result without unnecessary extras.`;
  }
  if (labelLower.includes('non-goal') || labelLower.includes('out of scope')) {
    return `- Out of scope for v1: nice-to-have polish that doesn't affect the core outcome of ${g}\n- Deferring optional add-ons until after initial feedback`;
  }
  if (labelLower.includes('outcome') || labelLower.includes('success') || labelLower.includes('kpi') || labelLower.includes('metric')) {
    return `1. Primary target: Hit a specific numeric goal for ${g} within 30 days.\n2. Quality check: Verify 100% of core checklist items and gather feedback from key stakeholders.`;
  }
  if (labelLower.includes('invite') || labelLower.includes('message') || labelLower.includes('email')) {
    return `Subject: You're invited — ${g}\n\nHi everyone,\nWe're moving forward with ${g}. Here's the date, key details, and what to bring. Please reply by Friday to confirm!`;
  }
  if (labelLower.includes('follow-up') || labelLower.includes('recap')) {
    return `Thanks again for being part of ${g}! Here's a quick recap of what we completed, links to key materials, and our top 2 next steps.`;
  }
  if (labelLower.includes('outline')) {
    return `1. Hook & goal for ${g}\n2. Key points or phases (3 bullets)\n3. Concrete next action & timeline`;
  }
  if (labelLower.includes('feedback') || labelLower.includes('lessons')) {
    return `What worked well:\n- Starting with a clear draft saved time.\n\nWhat to improve next time:\n- Confirm dependencies 2 days earlier.`;
  }
  if (labelLower.includes('quote') || labelLower.includes('vendor')) {
    return `Primary option: Provider A — Est. cost, timeline, and terms.\nBackup option: Provider B — Compare price and turnaround.`;
  }

  return `For "${input.label}" (${step.title}): Outline the key decision, owner, and concrete next detail needed for ${g}.`;
}

export function isStepInputFilled(input: CoachStepInput): boolean {
  switch (input.type) {
    case 'text':
      return Boolean(input.textValue?.trim());
    case 'table':
      return Boolean(
        input.tableValue?.rows.some((row) => row.some((cell) => cell.trim() !== '')),
      );
    case 'image':
      return Boolean(input.imageValue?.dataUrl);
    case 'link':
      return Boolean(input.linkUrl?.trim());
    case 'checklist':
      return Boolean(input.checklistValue?.some((item) => item.text.trim() !== ''));
  }
}

export function formatStepInputForNotes(input: CoachStepInput): string {
  if (!isStepInputFilled(input)) return '';

  const rubricLine =
    input.miniRubric && typeof input.miniRubric.score === 'number' && input.miniRubric.score > 0
      ? `\nMini Rubric: ${input.miniRubric.score}/100 (${input.miniRubric.criteria.filter((c) => c.met).length}/${input.miniRubric.criteria.length} criteria met)`
      : '';

  if (input.type === 'text') {
    return `${input.label}:\n${(input.textValue || '').trim()}${rubricLine}`;
  }
  if (input.type === 'table' && input.tableValue) {
    const header = `| ${input.tableValue.columns.join(' | ')} |`;
    const divider = `| ${input.tableValue.columns.map(() => '---').join(' | ')} |`;
    const rows = input.tableValue.rows
      .filter((r) => r.some((cell) => cell.trim() !== ''))
      .map((r) => `| ${r.map((c) => c.trim().replace(/\n/g, ' ')).join(' | ')} |`);
    return `${input.label}:\n${[header, divider, ...rows].join('\n')}${rubricLine}`;
  }
  if (input.type === 'image' && input.imageValue) {
    const desc = input.imageValue.caption?.trim() || input.imageValue.fileName || 'Image attached';
    return `${input.label}: [Image attached — ${desc}]${rubricLine}`;
  }
  if (input.type === 'link') {
    const label = input.linkLabel?.trim();
    const url = (input.linkUrl || '').trim();
    return `${input.label}: ${label ? `${label} (${url})` : url}${rubricLine}`;
  }
  if (input.type === 'checklist' && input.checklistValue) {
    const lines = input.checklistValue
      .filter((i) => i.text.trim() !== '')
      .map((i) => `- [${i.done ? 'x' : ' '}] ${i.text.trim()}`);
    return `${input.label}:\n${lines.join('\n')}${rubricLine}`;
  }
  return '';
}

/**
 * Downscales and compresses an uploaded image File into a compact data URL
 * so it persists reliably in localStorage and Firestore documents.
 */
export function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1024,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Image file was empty.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
