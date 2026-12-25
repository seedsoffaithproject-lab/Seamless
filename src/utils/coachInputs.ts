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
    columns?: string[];
  },
): CoachStepInput {
  const id = options?.id || makeInputId(type);
  const base: CoachStepInput = {
    id,
    type,
    label: label.trim() || defaultLabelForType(type),
    prompt: options?.prompt?.trim() || undefined,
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
