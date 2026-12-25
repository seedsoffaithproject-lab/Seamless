import type {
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
  },
): CoachStepInput {
  const id = options?.id || makeInputId(type);
  const base: CoachStepInput = {
    id,
    type,
    label: label.trim() || defaultLabelForType(type),
    prompt: options?.prompt?.trim() || undefined,
    example: options?.example?.trim() || undefined,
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
        rows: [
          columns.map(() => ''),
          columns.map(() => ''),
        ],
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
      checklistValue: [
        { id: makeInputId('item'), text: '', done: false },
      ],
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

function pickTableColumns(corpus: string): { label: string; columns: string[]; prompt: string } {
  if (/\b(budget|cost|expense|quote|pricing|spend|financial)\b/.test(corpus)) {
    return {
      label: 'Budget Breakdown Table',
      columns: ['Item', 'Estimated Cost', 'Actual', 'Status'],
      prompt: 'Track line items, cost estimates, and payment status.',
    };
  }
  if (/\b(run-of-show|run of show|schedule|timeline|agenda|itinerary|time slot)\b/.test(corpus)) {
    return {
      label: 'Schedule / Run-of-Show Table',
      columns: ['Time', 'Activity', 'Owner', 'Notes'],
      prompt: 'Map each time block, activity, and responsible person.',
    };
  }
  if (/\b(vendor|supplier|contact|speaker|helper|roster|stakeholder|team|guest list)\b/.test(corpus)) {
    return {
      label: 'Contacts & Owners Table',
      columns: ['Name / Vendor', 'Role', 'Contact', 'Status'],
      prompt: 'Keep key people, roles, and confirmation status in one place.',
    };
  }
  if (/\b(compar|option|pros|cons|matrix|rubric|evaluat|trade-?off|criteria)\b/.test(corpus)) {
    return {
      label: 'Comparison Matrix',
      columns: ['Option', 'Pros', 'Cons', 'Decision'],
      prompt: 'Compare your options side by side before locking in a choice.',
    };
  }
  return {
    label: 'Working Table',
    columns: ['Item', 'Owner', 'Due / Target', 'Notes'],
    prompt: 'Organize rows and columns for this step deliverable.',
  };
}

/**
 * Automatically infers appropriate interactive input sections (text, table,
 * image, link, list) from a coaching step's title, summary, and checklist.
 * Used as a smart default for offline playbooks, existing saved sessions,
 * and as a fallback when an AI-generated step omits structured inputs.
 */
export function inferStepInputs(step: CoachStep): CoachStepInput[] {
  const corpus = [step.title, step.summary, ...(step.checklist || [])]
    .join(' ')
    .toLowerCase();

  const result: CoachStepInput[] = [];
  const usedLabels = new Set<string>();

  const pushUnique = (input: CoachStepInput) => {
    const key = input.label.toLowerCase();
    if (usedLabels.has(key) || result.length >= 3) return;
    usedLabels.add(key);
    result.push(input);
  };

  // Specific written statement / brief / deliverable cues
  if (/\b(objective statement|1-sentence goal|one-sentence goal|mission statement|goal statement)\b/.test(corpus)) {
    pushUnique(
      createEmptyStepInput('text', 'Objective Statement', {
        id: `${step.id}-in-obj`,
        prompt: 'Write a clear, concise statement of what this step or project aims to achieve.',
      }),
    );
  } else if (/\b(non-goals?|out of scope)\b/.test(corpus)) {
    pushUnique(
      createEmptyStepInput('text', 'Non-Goals', {
        id: `${step.id}-in-nongoals`,
        prompt: 'List what is intentionally out of scope to keep focus tight.',
      }),
    );
  } else if (/\b(measurable outcomes?|success criteria|kpi|metrics?|definition of done)\b/.test(corpus)) {
    pushUnique(
      createEmptyStepInput('text', 'Measurable Outcomes & Success Criteria', {
        id: `${step.id}-in-kpi`,
        prompt: 'Define concrete numbers or milestones that confirm success.',
      }),
    );
  } else if (/\b(invite copy|email draft|thank-you|recap|announcement|script|pitch|outline|bio|copy|proposal|brief|summary|plan|message|lessons)\b/.test(corpus)) {
    let label = 'Draft / Written Deliverable';
    if (/\binvite|invitation\b/.test(corpus)) label = 'Invitation Copy Draft';
    else if (/\bthank-you|recap\b/.test(corpus)) label = 'Follow-Up & Recap Draft';
    else if (/\bemail|announcement|message\b/.test(corpus)) label = 'Message / Email Draft';
    else if (/\bscript|pitch\b/.test(corpus)) label = 'Script / Pitch Draft';
    else if (/\boutline\b/.test(corpus)) label = 'Outline';
    else if (/\bbrief|proposal\b/.test(corpus)) label = 'Brief / Proposal';
    else if (/\blessons|feedback|retro\b/.test(corpus)) label = 'Feedback & Lessons Learned';

    pushUnique(
      createEmptyStepInput('text', label, {
        id: `${step.id}-in-draft`,
        prompt: 'Draft and refine your content directly inside this step.',
      }),
    );
  }

  // Table / matrix / schedule / contact list cues
  if (
    /\b(table|spreadsheet|matrix|budget|cost|quote|run-of-show|run of show|schedule|timeline|agenda|itinerary|contact list|vendor|supplier|roster|guest list|compar|rubric|sheet|tracker|breakdown)\b/.test(
      corpus,
    )
  ) {
    const spec = pickTableColumns(corpus);
    pushUnique(
      createEmptyStepInput('table', spec.label, {
        id: `${step.id}-in-tbl`,
        columns: spec.columns,
        prompt: spec.prompt,
      }),
    );
  }

  // Image / visual / mockup / design cues
  if (
    /\b(image|photo|moodboard|mood board|mockup|wireframe|sketch|logo|banner|poster|flyer|cover art|visual|screenshot|thumbnail|diagram|branding|artwork|slides? deck)\b/.test(
      corpus,
    )
  ) {
    let label = 'Visual / Image Upload';
    if (/\bmoodboard|mood board\b/.test(corpus)) label = 'Moodboard Image';
    else if (/\bmockup|wireframe|prototype\b/.test(corpus)) label = 'Mockup / Wireframe';
    else if (/\blogo|branding\b/.test(corpus)) label = 'Logo / Brand Visual';
    else if (/\bposter|flyer|banner|thumbnail|cover art\b/.test(corpus)) label = 'Artwork / Graphic';
    else if (/\bphoto\b/.test(corpus)) label = 'Photo Upload';
    else if (/\bscreenshot\b/.test(corpus)) label = 'Screenshot';

    pushUnique(
      createEmptyStepInput('image', label, {
        id: `${step.id}-in-img`,
        prompt: 'Upload an image, sketch, or visual reference for this step.',
      }),
    );
  }

  // External link / doc / platform / repo cues
  if (/\b(platform link|join link|zoom|repo|github|figma|deck|slides|google doc|form link|rsvp link|url|website|landing page|recording)\b/.test(corpus)) {
    pushUnique(
      createEmptyStepInput('link', 'Reference / Deliverable Link', {
        id: `${step.id}-in-link`,
        prompt: 'Paste the URL to the document, deck, design, or live link.',
      }),
    );
  }

  // Always guarantee at least one helpful written section per step so every step has a workspace
  if (result.length === 0) {
    pushUnique(
      createEmptyStepInput('text', 'Step Draft & Deliverable', {
        id: `${step.id}-in-work`,
        prompt: 'Capture what you created or decided to complete this step.',
      }),
    );
  }

  return result;
}

export function getEffectiveStepInputs(step: CoachStep): CoachStepInput[] {
  if (Array.isArray(step.inputs)) {
    return step.inputs;
  }
  return inferStepInputs(step);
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
    return `Example items:\n- Draft v1 for ${g}\n- Share with one reviewer for quick feedback\n- Finalize and mark step done`;
  }

  // Text input examples
  if (labelLower.includes('objective')) {
    return `Deliver ${g} by setting clear scope, hitting key milestones on schedule, and achieving a measurable result without unnecessary extras.`;
  }
  if (labelLower.includes('non-goal')) {
    return `- Out of scope for v1: nice-to-have polish that doesn't affect the core outcome of ${g}\n- Deferring optional add-ons until after initial feedback`;
  }
  if (labelLower.includes('outcome') || labelLower.includes('success') || labelLower.includes('kpi')) {
    return `- Complete 100% of must-have checklist items on time\n- Confirm positive feedback or sign-off from key stakeholders within 1 week`;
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

  return `Draft for "${step.title}": For ${g}, focus first on completing the core requirement, then jot down your key decision and next action.`;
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
  if (input.type === 'text') {
    return `${input.label}:\n${(input.textValue || '').trim()}`;
  }
  if (input.type === 'table' && input.tableValue) {
    const header = `| ${input.tableValue.columns.join(' | ')} |`;
    const divider = `| ${input.tableValue.columns.map(() => '---').join(' | ')} |`;
    const rows = input.tableValue.rows
      .filter((r) => r.some((cell) => cell.trim() !== ''))
      .map((r) => `| ${r.map((c) => c.trim().replace(/\n/g, ' ')).join(' | ')} |`);
    return `${input.label}:\n${[header, divider, ...rows].join('\n')}`;
  }
  if (input.type === 'image' && input.imageValue) {
    const desc = input.imageValue.caption?.trim() || input.imageValue.fileName || 'Image attached';
    return `${input.label}: [Image attached — ${desc}]`;
  }
  if (input.type === 'link') {
    const label = input.linkLabel?.trim();
    const url = (input.linkUrl || '').trim();
    return `${input.label}: ${label ? `${label} (${url})` : url}`;
  }
  if (input.type === 'checklist' && input.checklistValue) {
    const lines = input.checklistValue
      .filter((i) => i.text.trim() !== '')
      .map((i) => `- [${i.done ? 'x' : ' '}] ${i.text.trim()}`);
    return `${input.label}:\n${lines.join('\n')}`;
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
