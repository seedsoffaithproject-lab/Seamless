import type {
  CoachDepth,
  CoachEvaluationCriterion,
  CoachMiniRubric,
  CoachSession,
  CoachSource,
  CoachStep,
  CoachStepEvaluation,
  CoachStepInput,
  CoachStepInputType,
  CrossProjectConflict,
  PreMortemRisk,
  Project,
  ProjectCategory,
  SidekickPayload,
  TaskPriority,
  TaskRecommendation,
} from '../types/project';
import {
  buildMiniRubricFromLabels,
  createEmptyStepInput,
  formatStepInputForNotes,
  getEffectiveStepInputs,
  inferMiniRubricForInput,
  inferStepInputs,
} from '../utils/coachInputs';
import { ACADEMIC_RUBRIC_CRITERIA } from '../utils/coachRubric';
import { sanitizeExternalUrl } from '../utils/dateAndExport';

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function getApiKey(): string {
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Missing VITE_GEMINI_API_KEY. Add VITE_GEMINI_API_KEY to your .env or Vercel environment variables to use AI features.',
    );
  }
  return apiKey;
}

function getCategorySchemaGuide(category: ProjectCategory): string {
  switch (category) {
    case 'Event':
      return `Category "Event" preset fields:
- eventDateTime: string (e.g. "2027-02-18 09:00" or clear date & time)
- venueLocation: string (venue name and city/address)
- estimatedGuestCount: string (numeric string or estimate, e.g. "120")
- themeDressCode: string (e.g. "Modern Minimalist / Smart Casual")
- keyVendorsContacts: string (catering, AV, photographer, key contacts)`;
    case 'Creative':
      return `Category "Creative" preset fields:
- mediumFormat: string (e.g. "Video", "Design", "Writing", "Music")
- targetAudiencePlatform: string (target audience and publishing platform)
- moodAestheticKeywords: string (comma-separated visual/tonal mood keywords)
- deliverableSpecsDimensions: string (aspect ratios, file formats, resolution, word count, etc.)
- hardPublishingDeadline: string (YYYY-MM-DD date string if inferable)`;
    case 'Project':
      return `Category "Project" preset fields:
- objectiveScopeSummary: string (concise project objective and scope)
- startDate: string (YYYY-MM-DD)
- targetLaunchDate: string (YYYY-MM-DD)
- leadOwnerStakeholders: string (lead owner and key stakeholders)
- primarySuccessMetric: string (clear KPI)
- riskLevel: "Low" | "Medium" | "High"`;
    case 'Task':
      return `Category "Task" preset fields:
- priorityLevel: "Low" | "Medium" | "High" | "Urgent"
- dueDateTime: string (date and time string, e.g. "2027-01-12 17:00")
- estimatedTimeHours: string (numeric hours estimate, e.g. "4")
- contextLocation: string (e.g. "Computer", "Errands", "Phone", "Office")
- blockingPrerequisiteNotes: string (dependencies or prerequisite notes)`;
    case 'Other':
      return `Category "Other" preset fields:
- generalGoalPurpose: string (overall goal or purpose)
- targetCompletionDate: string (YYYY-MM-DD)
- customField1Label: string (meaningful custom label relevant to notes)
- customField1Value: string (value for custom field 1)
- customField2Label: string (meaningful custom label relevant to notes)
- customField2Value: string (value for custom field 2)
- freeformNotes: string (additional structured notes)`;
  }
}

function buildPresetResponseSchema(category: ProjectCategory) {
  switch (category) {
    case 'Event':
      return {
        type: 'OBJECT',
        properties: {
          eventDateTime: { type: 'STRING' },
          venueLocation: { type: 'STRING' },
          estimatedGuestCount: { type: 'STRING' },
          themeDressCode: { type: 'STRING' },
          keyVendorsContacts: { type: 'STRING' },
        },
      };
    case 'Creative':
      return {
        type: 'OBJECT',
        properties: {
          mediumFormat: { type: 'STRING' },
          targetAudiencePlatform: { type: 'STRING' },
          moodAestheticKeywords: { type: 'STRING' },
          deliverableSpecsDimensions: { type: 'STRING' },
          hardPublishingDeadline: { type: 'STRING' },
        },
      };
    case 'Project':
      return {
        type: 'OBJECT',
        properties: {
          objectiveScopeSummary: { type: 'STRING' },
          startDate: { type: 'STRING' },
          targetLaunchDate: { type: 'STRING' },
          leadOwnerStakeholders: { type: 'STRING' },
          primarySuccessMetric: { type: 'STRING' },
          riskLevel: { type: 'STRING' },
        },
      };
    case 'Task':
      return {
        type: 'OBJECT',
        properties: {
          priorityLevel: { type: 'STRING' },
          dueDateTime: { type: 'STRING' },
          estimatedTimeHours: { type: 'STRING' },
          contextLocation: { type: 'STRING' },
          blockingPrerequisiteNotes: { type: 'STRING' },
        },
      };
    case 'Other':
      return {
        type: 'OBJECT',
        properties: {
          generalGoalPurpose: { type: 'STRING' },
          targetCompletionDate: { type: 'STRING' },
          customField1Label: { type: 'STRING' },
          customField1Value: { type: 'STRING' },
          customField2Label: { type: 'STRING' },
          customField2Value: { type: 'STRING' },
          freeformNotes: { type: 'STRING' },
        },
      };
  }
}

function buildSidekickSchema(category: ProjectCategory) {
  switch (category) {
    case 'Event':
      return {
        type: 'OBJECT',
        properties: {
          headline: { type: 'STRING' },
          summary: { type: 'STRING' },
          timeline: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                timeSlot: { type: 'STRING' },
                segment: { type: 'STRING' },
                owner: { type: 'STRING' },
                details: { type: 'STRING' },
              },
              required: ['timeSlot', 'segment', 'owner', 'details'],
            },
          },
          vendorChecklist: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: ['headline', 'summary', 'timeline', 'vendorChecklist'],
      };
    case 'Creative':
      return {
        type: 'OBJECT',
        properties: {
          headline: { type: 'STRING' },
          summary: { type: 'STRING' },
          titleIdeas: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          hooksAndConcepts: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                conceptTitle: { type: 'STRING' },
                hook: { type: 'STRING' },
                visualDirection: { type: 'STRING' },
              },
              required: ['conceptTitle', 'hook', 'visualDirection'],
            },
          },
          outlineBeats: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: ['headline', 'summary', 'titleIdeas', 'hooksAndConcepts', 'outlineBeats'],
      };
    case 'Project':
      return {
        type: 'OBJECT',
        properties: {
          headline: { type: 'STRING' },
          statusBadge: { type: 'STRING' },
          executiveSummary: { type: 'STRING' },
          completedHighlights: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          upcomingMilestones: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          risksAndAsks: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: [
          'headline',
          'statusBadge',
          'executiveSummary',
          'completedHighlights',
          'upcomingMilestones',
          'risksAndAsks',
        ],
      };
    case 'Task':
      return {
        type: 'OBJECT',
        properties: {
          headline: { type: 'STRING' },
          summary: { type: 'STRING' },
          microSteps: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                stepNumber: { type: 'INTEGER' },
                action: { type: 'STRING' },
                duration: { type: 'STRING' },
                frictionBuster: { type: 'STRING' },
              },
              required: ['stepNumber', 'action', 'duration', 'frictionBuster'],
            },
          },
        },
        required: ['headline', 'summary', 'microSteps'],
      };
    case 'Other':
      return {
        type: 'OBJECT',
        properties: {
          headline: { type: 'STRING' },
          summary: { type: 'STRING' },
          suggestedMilestones: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                rationale: { type: 'STRING' },
              },
              required: ['title', 'rationale'],
            },
          },
          suggestedCustomFields: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                label: { type: 'STRING' },
                suggestedValue: { type: 'STRING' },
                whyUseful: { type: 'STRING' },
              },
              required: ['label', 'suggestedValue', 'whyUseful'],
            },
          },
        },
        required: ['headline', 'summary', 'suggestedMilestones', 'suggestedCustomFields'],
      };
  }
}

async function callGeminiStructured<T>(
  prompt: string,
  responseSchema: Record<string, unknown>,
  extraParts: Array<Record<string, unknown>> = [],
): Promise<T> {
  const apiKey = getApiKey();

  let response: Response;
  try {
    response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }, ...extraParts],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
    });
  } catch (networkErr: unknown) {
    throw new Error(
      networkErr instanceof Error
        ? `Network error calling Gemini API: ${networkErr.message}`
        : 'Network error calling Gemini API.',
    );
  }

  const rawText = await response.text();
  let parsedEnvelope: {
    error?: { message?: string; status?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null = null;

  try {
    parsedEnvelope = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsedEnvelope = null;
  }

  if (!response.ok) {
    const apiMsg = parsedEnvelope?.error?.message;
    const fallbackSnippet = rawText ? rawText.slice(0, 220).trim() : response.statusText;
    throw new Error(
      apiMsg || `Gemini API request failed (${response.status}): ${fallbackSnippet}`,
    );
  }

  if (!parsedEnvelope) {
    throw new Error(
      `Gemini API returned an unexpected non-JSON response: ${rawText.slice(0, 180)}`,
    );
  }

  const candidateText = parsedEnvelope.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!candidateText) {
    const blockReason =
      parsedEnvelope.promptFeedback?.blockReason ||
      parsedEnvelope.candidates?.[0]?.finishReason ||
      'unknown reason';
    throw new Error(`Gemini returned no structured content (${blockReason}).`);
  }

  try {
    return JSON.parse(candidateText) as T;
  } catch {
    throw new Error('Gemini returned malformed JSON output. Please try again.');
  }
}

export async function autoPopulateProjectPlan(
  project: Project,
  notesInput: string,
): Promise<{
  presetDetails: Record<string, string>;
  tasks: Array<{
    title: string;
    dueDate: string;
    priority: string;
    estimatedTime: string;
    notes: string;
  }>;
  suggestedTotalBudget: number;
  budgetItems: Array<{
    name: string;
    category: string;
    estimatedCost: number;
  }>;
}> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const budgetEnabled = Boolean(project.budget?.enabled);

  const prompt = `You are an expert operations and project planner for seamless.
Today's date is ${todayIso}.

Project Title: ${project.title || 'Untitled Project'}
Project Category: ${project.category}

Current Preset Details (some fields may already be filled, others are empty):
${JSON.stringify(project.presetDetails || {}, null, 2)}

Existing Tasks (${project.tasks.length}):
${JSON.stringify(project.tasks.map((t) => ({ title: t.title, status: t.status })).slice(0, 20))}

Budget Tracking Enabled: ${budgetEnabled ? 'YES' : 'NO'}
${budgetEnabled ? `Current Budget State: ${JSON.stringify(project.budget)}` : ''}

User Rough Notes / Goal:
"""
${notesInput.trim()}
"""

Instructions:
1. Analyze the user's rough notes and the project category (${project.category}).
2. ${getCategorySchemaGuide(project.category)}
   Populate ONLY missing or empty preset detail fields with smart, realistic, concrete values inferred from the notes (or practical defaults anchored after ${todayIso}). For fields that already have non-empty values in Current Preset Details, return empty string so existing user entries are respected.
3. Generate between 5 and 8 concrete, actionable, non-duplicate tasks tailored specifically to this "${project.category}" workflow.
   - Each task must have a clear action-oriented title, a realistic YYYY-MM-DD dueDate, a priority ("Low", "Medium", "High", or "Urgent"), an estimatedTime string (e.g. "30m", "1.5h", "3h"), and helpful execution notes.
${
  budgetEnabled
    ? `4. Because Budget Tracking is enabled, ALSO suggest 3 to 5 realistic initial budget line items (name, category, estimatedCost as a positive number) and a suggestedTotalBudget (number) inferred from the notes and project scale.`
    : `4. Budget Tracking is disabled; return an empty budgetItems array and 0 for suggestedTotalBudget.`
}`;

  return callGeminiStructured(prompt, {
    type: 'OBJECT',
    properties: {
      presetDetails: buildPresetResponseSchema(project.category),
      tasks: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            dueDate: { type: 'STRING' },
            priority: { type: 'STRING' },
            estimatedTime: { type: 'STRING' },
            notes: { type: 'STRING' },
          },
          required: ['title', 'dueDate', 'priority', 'estimatedTime', 'notes'],
        },
      },
      suggestedTotalBudget: { type: 'NUMBER' },
      budgetItems: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING' },
            category: { type: 'STRING' },
            estimatedCost: { type: 'NUMBER' },
          },
          required: ['name', 'category', 'estimatedCost'],
        },
      },
    },
    required: ['presetDetails', 'tasks', 'suggestedTotalBudget', 'budgetItems'],
  });
}

export async function estimateProjectBudget(project: Project): Promise<{
  suggestedTotalBudget: number;
  items: Array<{
    name: string;
    category: string;
    estimatedCost: number;
  }>;
}> {
  const prompt = `You are an expert financial and production estimator for seamless.

Project Title: ${project.title}
Category: ${project.category}

Preset Details:
${JSON.stringify(project.presetDetails || {}, null, 2)}

Tasks (${project.tasks.length}):
${JSON.stringify(project.tasks.map((t) => ({ title: t.title, status: t.status })).slice(0, 25))}

Current Total Budget Cap ($): ${Number(project.budget?.totalBudget || 0)}
Existing Line Items (${project.budget?.items?.length || 0}):
${JSON.stringify((project.budget?.items || []).map((i) => i.name))}

Instructions:
Suggest 4 to 6 realistic, distinct expense line items tailored to this "${project.category}" plan and its preset details (avoid duplicating existing line items).
For each item provide:
- name: clear expense item name
- category: short expense tag (e.g. "Venue", "Catering", "AV & Tech", "Production", "Talent", "Software", "Marketing", "Contingency")
- estimatedCost: realistic positive dollar amount (number)
Also provide suggestedTotalBudget (number) if the user hasn't set a budget cap yet or needs a benchmark.`;

  return callGeminiStructured(prompt, {
    type: 'OBJECT',
    properties: {
      suggestedTotalBudget: { type: 'NUMBER' },
      items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING' },
            category: { type: 'STRING' },
            estimatedCost: { type: 'NUMBER' },
          },
          required: ['name', 'category', 'estimatedCost'],
        },
      },
    },
    required: ['suggestedTotalBudget', 'items'],
  });
}

export async function runPreMortemCheck(project: Project): Promise<{
  risks: PreMortemRisk[];
}> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const budgetContext = project.budget?.enabled
    ? `Budget Tracking Enabled: Total Budget $${Number(project.budget.totalBudget || 0)}, Line Items: ${JSON.stringify(project.budget.items || [])}`
    : 'Budget Tracking: Not enabled';

  const prompt = `You are conducting a sharp Pre-Mortem Risk Analysis for a "${project.category}" plan in seamless.
Today's date is ${todayIso}.

Project Title: ${project.title}
Category: ${project.category}

Preset Details:
${JSON.stringify(project.presetDetails || {}, null, 2)}

${budgetContext}

All Project Tasks (both active and completed, ${project.tasks.length} total):
${JSON.stringify(project.tasks, null, 2)}

Instructions:
Identify exactly 3 high-signal potential bottlenecks, cost overrun risks (when budget tracking is enabled), or blind spots specific to this "${project.category}" plan based on the details, budget status, and full task history above.
For each of the 3 risks, provide:
- title: short, concrete risk title
- severity: "High", "Medium", or "Low"
- blindSpot: 1-2 sentence explanation of why this could derail this specific project
- mitigation: concrete preventive action that could immediately be added as a task`;

  return callGeminiStructured(prompt, {
    type: 'OBJECT',
    properties: {
      risks: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            severity: { type: 'STRING' },
            blindSpot: { type: 'STRING' },
            mitigation: { type: 'STRING' },
          },
          required: ['title', 'severity', 'blindSpot', 'mitigation'],
        },
      },
    },
    required: ['risks'],
  });
}

export async function recommendBestTask(
  contextInput: string,
  projects: Project[],
): Promise<TaskRecommendation> {
  const candidateTasks = projects
    .filter((p) => p.status !== 'Completed')
    .flatMap((p) =>
      (p.tasks || [])
        .filter((t) => t.status !== 'done')
        .map((t) => ({
          projectId: p.id,
          projectTitle: p.title,
          projectCategory: p.category,
          projectStatus: p.status,
          taskId: t.id,
          taskTitle: t.title,
          taskStatus: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
          estimatedTime: t.estimatedTime || 'Unspecified',
          notes: t.notes || '',
        })),
    );

  if (candidateTasks.length === 0) {
    throw new Error('All tasks across your active projects are already completed!');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const prompt = `You are a sharp personal productivity triage assistant.
Today's date is ${todayIso}.

User's Current Situation (time available, energy level, location/device):
"${contextInput.trim()}"

All Incomplete Tasks Across Active Projects:
${JSON.stringify(candidateTasks, null, 2)}

Instructions:
Select the SINGLE BEST task from the list above for the user to tackle right now given their time, energy, and context, balancing urgency, due dates, priority, and realistic fit.
You MUST return an exact projectId, projectTitle, taskId, and taskTitle from the candidate list above.`;

  return callGeminiStructured<TaskRecommendation>(prompt, {
    type: 'OBJECT',
    properties: {
      projectId: { type: 'STRING' },
      projectTitle: { type: 'STRING' },
      taskId: { type: 'STRING' },
      taskTitle: { type: 'STRING' },
      estimatedTime: { type: 'STRING' },
      priority: { type: 'STRING' },
      reason: { type: 'STRING' },
      quickStartTip: { type: 'STRING' },
    },
    required: [
      'projectId',
      'projectTitle',
      'taskId',
      'taskTitle',
      'estimatedTime',
      'priority',
      'reason',
      'quickStartTip',
    ],
  });
}

export async function detectCrossProjectConflicts(projects: Project[]): Promise<{
  hasConflicts: boolean;
  conflicts: CrossProjectConflict[];
}> {
  const activeProjects = projects.filter((p) => p.status !== 'Completed');
  if (activeProjects.length < 2) {
    return { hasConflicts: false, conflicts: [] };
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const snapshot = activeProjects.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    status: p.status,
    presetDetails: p.presetDetails,
    upcomingTasks: (p.tasks || [])
      .filter((t) => t.status !== 'done')
      .map((t) => ({
        title: t.title,
        dueDate: t.dueDate,
        priority: t.priority,
        estimatedTime: t.estimatedTime || '',
      })),
  }));

  const prompt = `You are a cross-project schedule and capacity analyst.
Today's date is ${todayIso}.

Active Projects Snapshot:
${JSON.stringify(snapshot, null, 2)}

Instructions:
Analyze deadlines, event dates, hard publishing deadlines, target launch dates, and upcoming high-priority task clusters across DIFFERENT projects.
Detect genuine scheduling collisions, same-week deadline pile-ups (e.g., an Event date colliding with a Creative hard deadline or multiple Urgent/High deliverables in the same 3-5 day window), or overloaded weeks.
Only report real, concrete collisions supported by the dates in the data. If dates are well-spaced with no meaningful collision, set hasConflicts to false and return an empty array. Return at most 3 high-signal conflicts.`;

  return callGeminiStructured(prompt, {
    type: 'OBJECT',
    properties: {
      hasConflicts: { type: 'BOOLEAN' },
      conflicts: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            severity: { type: 'STRING' },
            involvedProjects: {
              type: 'ARRAY',
              items: { type: 'STRING' },
            },
            timeframe: { type: 'STRING' },
            description: { type: 'STRING' },
            suggestion: { type: 'STRING' },
          },
          required: [
            'title',
            'severity',
            'involvedProjects',
            'timeframe',
            'description',
            'suggestion',
          ],
        },
      },
    },
    required: ['hasConflicts', 'conflicts'],
  });
}

export async function runCategorySidekick(project: Project): Promise<SidekickPayload> {
  const todayIso = new Date().toISOString().slice(0, 10);

  let taskDirective = '';
  switch (project.category) {
    case 'Event':
      taskDirective = `Generate a practical, minute-by-minute "Run-of-Show" event day timeline and a concrete vendor & logistics checklist grounded in the venue, guest count, theme/dress code, vendors, budget (if enabled), and all tasks provided.`;
      break;
    case 'Creative':
      taskDirective = `Act as a "Creative Brief & Hook Polisher": generate 4 punchy title ideas, 3 distinct creative concepts/hooks with visual direction matching the mood/aesthetic keywords and target audience/platform, and structured outline/shot beats.`;
      break;
    case 'Project':
      taskDirective = `Draft a crisp, executive-ready "Stakeholder Update" summarizing completed work (from completed tasks), upcoming milestones (from active tasks), budget health (if budget tracking is enabled), overall status health, and key risks or asks.`;
      break;
    case 'Task':
      taskDirective = `Act as a "5-Minute Micro-Step Breaker": break the remaining active work into 5 to 7 tiny, ultra-low-friction 5-minute starter steps to defeat procrastination and build instant momentum.`;
      break;
    case 'Other':
      taskDirective = `Act as a "Custom Structure Advisor": analyze the general goal, custom fields, notes, and existing tasks to propose 3 concrete milestones and 3 tailored custom tracking fields that elevate clarity.`;
      break;
  }

  const budgetContext = project.budget?.enabled
    ? `Budget Tracking Enabled: Total Budget $${Number(project.budget.totalBudget || 0)}, Items: ${JSON.stringify(project.budget.items || [])}`
    : 'Budget Tracking: Not enabled';

  const prompt = `You are a specialized AI Sidekick in seamless.
Today's date is ${todayIso}.

Project Title: ${project.title}
Category: ${project.category}
Status: ${project.status}

Preset Details:
${JSON.stringify(project.presetDetails || {}, null, 2)}

${budgetContext}

All Tasks (active and completed, ${project.tasks.length} total):
${JSON.stringify(project.tasks, null, 2)}

Task:
${taskDirective}`;

  const data = await callGeminiStructured(prompt, buildSidekickSchema(project.category));
  return {
    category: project.category,
    data,
  } as SidekickPayload;
}

interface GroundingEnvelope {
  error?: { message?: string; status?: string };
  promptFeedback?: { blockReason?: string };
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      webSearchQueries?: string[];
      groundingChunks?: Array<{
        web?: { uri?: string; title?: string };
      }>;
    };
  }>;
}

function extractGroundingData(envelope: GroundingEnvelope): {
  sources: CoachSource[];
  searchQueries: string[];
} {
  const metadata = envelope.candidates?.[0]?.groundingMetadata;
  const searchQueries = Array.isArray(metadata?.webSearchQueries)
    ? metadata.webSearchQueries.filter((q): q is string => typeof q === 'string' && q.trim() !== '')
    : [];

  const seenUrls = new Set<string>();
  const sources: CoachSource[] = [];
  for (const chunk of metadata?.groundingChunks ?? []) {
    const rawUri = chunk.web?.uri;
    const safeUrl = sanitizeExternalUrl(rawUri ?? '');
    if (!safeUrl || seenUrls.has(safeUrl)) continue;
    seenUrls.add(safeUrl);
    let fallbackHost = safeUrl;
    try {
      fallbackHost = new URL(safeUrl).hostname.replace(/^www\./, '');
    } catch {
      // Keep URL fallback
    }
    sources.push({
      title: (chunk.web?.title || fallbackHost).trim(),
      url: safeUrl,
    });
  }

  return { sources, searchQueries };
}

async function callGeminiWithSearch(prompt: string): Promise<{
  text: string;
  sources: CoachSource[];
  searchQueries: string[];
}> {
  const apiKey = getApiKey();

  let response: Response;
  try {
    response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        tools: [{ google_search: {} }],
      }),
    });
  } catch (networkErr: unknown) {
    throw new Error(
      networkErr instanceof Error
        ? `Network error calling Gemini API: ${networkErr.message}`
        : 'Network error calling Gemini API.',
    );
  }

  const rawText = await response.text();
  let parsedEnvelope: GroundingEnvelope | null = null;
  try {
    parsedEnvelope = rawText ? (JSON.parse(rawText) as GroundingEnvelope) : null;
  } catch {
    parsedEnvelope = null;
  }

  if (!response.ok) {
    const apiMsg = parsedEnvelope?.error?.message;
    const fallbackSnippet = rawText ? rawText.slice(0, 220).trim() : response.statusText;
    throw new Error(
      apiMsg || `Gemini Search request failed (${response.status}): ${fallbackSnippet}`,
    );
  }

  if (!parsedEnvelope) {
    throw new Error(
      `Gemini API returned an unexpected non-JSON response: ${rawText.slice(0, 180)}`,
    );
  }

  const textParts = parsedEnvelope.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? '')
    .filter(Boolean)
    .join('\n')
    .trim();

  if (!textParts) {
    const blockReason =
      parsedEnvelope.promptFeedback?.blockReason ||
      parsedEnvelope.candidates?.[0]?.finishReason ||
      'unknown reason';
    throw new Error(`Gemini returned no grounded content (${blockReason}).`);
  }

  const { sources, searchQueries } = extractGroundingData(parsedEnvelope);
  return { text: textParts, sources, searchQueries };
}

function parseJsonObjectLoose(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const candidates: string[] = [trimmed];

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    candidates.unshift(fencedMatch[1].trim());
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

const COACH_PRIORITIES = new Set<TaskPriority>(['Low', 'Medium', 'High', 'Urgent']);

function normalizeCoachPriority(value: unknown): TaskPriority {
  if (typeof value === 'string' && COACH_PRIORITIES.has(value as TaskPriority)) {
    return value as TaskPriority;
  }
  return 'Medium';
}

function fallbackParseStepsFromText(text: string): CoachStep[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const steps: CoachStep[] = [];
  for (const line of lines) {
    const match = line.match(/^(?:Step\s+\d+[:.-]?|\d+[.)]|[-*])\s+(.+)/i);
    if (!match) continue;
    const cleaned = match[1].replace(/\*\*/g, '').trim();
    if (cleaned.length < 4 || cleaned.length > 180) continue;
    const [titlePart, ...rest] = cleaned.split(/:\s+/);
    steps.push({
      id: `coach-step-${Date.now()}-${steps.length}`,
      title: (titlePart || cleaned).slice(0, 90),
      phase: steps.length < 2 ? 'Prepare' : steps.length < 5 ? 'Execute' : 'Finish',
      summary: rest.length > 0 ? rest.join(': ') : cleaned,
      checklist: [],
      checkedItems: [],
      proTip: 'Check your saved source links for detailed examples and templates.',
      estimatedTime: '45m',
      priority: steps.length === 0 ? 'High' : 'Medium',
      suggestedDueDays: Math.min(30, (steps.length + 1) * 2),
      completed: false,
      followUps: [],
    });
    if (steps.length >= 7) break;
  }
  return steps;
}

export async function runAiWebCoach(params: {
  goal: string;
  category: ProjectCategory;
  depth: CoachDepth;
  project?: Project | null;
  inputs?: {
    objectiveStatement?: string;
    measurableOutcomes?: string;
    nonGoals?: string;
    constraints?: string;
  };
}): Promise<CoachSession> {
  const { goal, category, depth, project, inputs } = params;
  const todayIso = new Date().toISOString().slice(0, 10);
  const stepCountGuide =
    depth === 'quick' ? '4 to 5 concise steps' : depth === 'deep' ? '7 to 9 detailed steps' : '5 to 7 practical steps';

  const projectContextBlock = project
    ? `\nExisting Project Context:\n- Title: ${project.title}\n- Category: ${project.category}\n- Status: ${project.status}\n- Existing tasks (${project.tasks.length}): ${project.tasks.slice(0, 12).map((t) => t.title).join('; ') || 'none yet'}\n- Notes excerpt: ${(project.notesContent || '').slice(0, 350)}\n`
    : '';

  const briefParts = [
    inputs?.objectiveStatement?.trim() ? `- Objective Statement: ${inputs.objectiveStatement.trim()}` : '',
    inputs?.measurableOutcomes?.trim() ? `- Measurable Outcomes: ${inputs.measurableOutcomes.trim()}` : '',
    inputs?.nonGoals?.trim() ? `- Non-Goals (out of scope): ${inputs.nonGoals.trim()}` : '',
    inputs?.constraints?.trim() ? `- Constraints & Notes: ${inputs.constraints.trim()}` : '',
  ].filter(Boolean);
  const briefContextBlock = briefParts.length > 0 ? `\nUser Planning Brief:\n${briefParts.join('\n')}\n` : '';

  const prompt = `You are a practical, research-backed Step-by-Step Coach inside seamless.
Today's date is ${todayIso}.

Use Google Search to find current, real-world best practices, common frameworks, realistic timelines, and frequent mistakes people make for the user's goal below. Synthesize what you actually find online into an encouraging, easy-to-follow walkthrough.

User Goal: "${goal.trim()}"
Category: ${category}
Detail Depth: ${depth} (${stepCountGuide})${projectContextBlock}${briefContextBlock}

Respond ONLY with a valid JSON object (no extra commentary before or after) matching this exact shape:
{
  "summary": "2-3 clear sentences summarizing the best-practice approach found across web sources.",
  "keyTakeaways": ["3 to 4 crisp headline takeaways grounded in what works best"],
  "watchOuts": ["2 to 3 common mistakes or pitfalls people run into and how to avoid them"],
  "steps": [
    {
      "title": "Action-oriented step title",
      "phase": "Short phase label (e.g. Discover, Plan, Build, Launch, Follow-Up)",
      "summary": "2-3 practical sentences explaining exactly what to do in this step and why.",
      "checklist": ["2 to 4 concrete micro-actions to check off"],
      "proTip": "One high-leverage tip from real practitioners.",
      "pitfall": "One common mistake to avoid on this step.",
      "examples": ["2 concrete, realistic examples tailored directly to the user's exact goal showing what a great result looks like"],
      "estimatedTime": "e.g. 30m, 1.5h, 3h",
      "priority": "Low | Medium | High | Urgent",
      "suggestedDueDays": 2,
      "inputs": [
        {
          "checklistItemIndex": 0,
          "type": "text | table | image | link | checklist",
          "label": "Short deliverable label matching that exact checklist item (e.g. Objective Statement, Measurable Outcomes, Non-Goals, Budget Breakdown Table)",
          "prompt": "1 concise sentence explaining what the user should fill in or upload",
          "example": "A concrete starter example tailored to the user's exact goal (for tables, show one sample row separated by ' | ' matching the columns)",
          "columns": ["Optional 2-5 column headers ONLY when type is table, e.g. Item, Owner, Cost, Status"],
          "miniRubricCriteria": ["3 short, specific checkable criteria showing what makes THIS single task answer great"]
        }
      ]
    }
  ]
}

CRITICAL: Every single item in "checklist" MUST have its own matching object in "inputs" (same count and order, with "checklistItemIndex": 0, 1, 2...). Each input needs a concrete goal-specific "example" and 3 crisp "miniRubricCriteria" tailored to that assignment. Use "text" for statements/outcomes/non-goals/drafts/summaries, "table" for schedules/budgets/comparisons/vendor lists/rosters, "image" for mockups/logos/moodboards/photos/diagrams, "link" for docs/decks/repos/URLs, and "checklist" for custom lists.
Make sure steps are ordered chronologically with increasing suggestedDueDays integers starting from 1.`;

  const { text, sources, searchQueries } = await callGeminiWithSearch(prompt);
  const parsed = parseJsonObjectLoose(text);

  const nowIso = new Date().toISOString();
  let summary = '';
  let keyTakeaways: string[] = [];
  let watchOuts: string[] = [];
  let steps: CoachStep[] = [];

  if (parsed) {
    summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    keyTakeaways = Array.isArray(parsed.keyTakeaways)
      ? parsed.keyTakeaways.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 6)
      : [];
    watchOuts = Array.isArray(parsed.watchOuts)
      ? parsed.watchOuts.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 5)
      : [];

    const validInputTypes = new Set<CoachStepInputType>(['text', 'table', 'image', 'link', 'checklist']);
    const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
    steps = rawSteps
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s, idx) => {
        const stepId = `coach-step-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
        const rawInputs = Array.isArray(s.inputs) ? s.inputs : [];
        const normalizedInputs: CoachStepInput[] = rawInputs
          .filter((inp): inp is Record<string, unknown> => Boolean(inp && typeof inp === 'object'))
          .slice(0, 6)
          .map((inp, inpIdx) => {
            const rawType = typeof inp.type === 'string' ? inp.type.trim().toLowerCase() : 'text';
            const inputType: CoachStepInputType = validInputTypes.has(rawType as CoachStepInputType)
              ? (rawType as CoachStepInputType)
              : 'text';
            const label = typeof inp.label === 'string' && inp.label.trim() ? inp.label.trim() : '';
            const promptText = typeof inp.prompt === 'string' ? inp.prompt.trim() : undefined;
            const exampleText = typeof inp.example === 'string' ? inp.example.trim() : undefined;
            const columns = Array.isArray(inp.columns)
              ? inp.columns.filter((c): c is string => typeof c === 'string' && c.trim() !== '')
              : undefined;
            const rawIdx = typeof inp.checklistItemIndex === 'number' ? inp.checklistItemIndex : inpIdx;
            const rubricLabels = Array.isArray(inp.miniRubricCriteria)
              ? inp.miniRubricCriteria
                  .filter((r): r is string => typeof r === 'string' && r.trim() !== '')
                  .slice(0, 3)
                  .map((r) => ({ label: r.trim() }))
              : [];

            const built = createEmptyStepInput(inputType, label, {
              id: `${stepId}-in-${inpIdx}`,
              prompt: promptText,
              example: exampleText,
              columns,
              checklistItemIndex: Math.max(0, Math.round(rawIdx)),
              miniRubric:
                rubricLabels.length > 0
                  ? buildMiniRubricFromLabels(rubricLabels, `${stepId}-in-${inpIdx}`)
                  : undefined,
            });
            if (!built.miniRubric) {
              built.miniRubric = inferMiniRubricForInput(built);
            }
            return built;
          });

        const parsedExamples = Array.isArray(s.examples)
          ? s.examples
              .filter((ex): ex is string => typeof ex === 'string' && ex.trim() !== '')
              .slice(0, 4)
          : undefined;

        const baseStep: CoachStep = {
          id: stepId,
          title: String(s.title || `Step ${idx + 1}`).trim(),
          phase: typeof s.phase === 'string' && s.phase.trim() ? s.phase.trim() : undefined,
          summary: String(s.summary || '').trim(),
          checklist: Array.isArray(s.checklist)
            ? s.checklist.filter((c): c is string => typeof c === 'string' && c.trim() !== '')
            : [],
          checkedItems: [],
          proTip: typeof s.proTip === 'string' ? s.proTip.trim() : '',
          pitfall: typeof s.pitfall === 'string' && s.pitfall.trim() ? s.pitfall.trim() : undefined,
          examples: parsedExamples && parsedExamples.length > 0 ? parsedExamples : undefined,
          estimatedTime: typeof s.estimatedTime === 'string' ? s.estimatedTime.trim() : '1h',
          priority: normalizeCoachPriority(s.priority),
          suggestedDueDays: Math.max(1, Math.round(Number(s.suggestedDueDays) || (idx + 1) * 2)),
          completed: false,
          followUps: [],
        };

        return {
          ...baseStep,
          inputs: normalizedInputs.length > 0 ? normalizedInputs : inferStepInputs(baseStep),
        };
      });
  }

  if (steps.length === 0) {
    steps = fallbackParseStepsFromText(text);
    if (!summary) {
      summary = text.replace(/```[\s\S]*?```/g, '').trim().slice(0, 420);
    }
  }

  if (steps.length === 0) {
    steps = [
      {
        id: `coach-step-${Date.now()}-0`,
        title: `Execute: ${goal.trim().slice(0, 60)}`,
        phase: 'Start',
        summary: text.trim().slice(0, 600),
        checklist: ['Review the cited web sources', 'Break this down into your next concrete action'],
        checkedItems: [],
        proTip: 'Use the follow-up box below to dig deeper into any part of this plan.',
        estimatedTime: '1h',
        priority: 'High',
        suggestedDueDays: 1,
        completed: false,
        followUps: [],
      },
    ];
  }

  return {
    id: `coach-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode: 'ai',
    goal: goal.trim(),
    category,
    summary:
      summary ||
      `Here is a web-researched step-by-step plan tailored to "${goal.trim()}".`,
    keyTakeaways,
    watchOuts,
    steps,
    sources,
    searchQueries,
    currentStepIndex: 0,
    linkedProjectId: project?.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function askCoachFollowUp(params: {
  goal: string;
  stepTitle: string;
  stepSummary: string;
  question: string;
}): Promise<{
  answer: string;
  sources: CoachSource[];
}> {
  const { goal, stepTitle, stepSummary, question } = params;
  const prompt = `You are a concise, practical step-by-step coach helping someone work through a plan.
Use Google Search if helpful to cite current best practices, tools, benchmarks, or concrete examples.

Overall Goal: "${goal}"
Current Step: "${stepTitle}" — ${stepSummary}
User Question: "${question.trim()}"

Give a clear, direct, actionable answer in 1 short paragraph plus up to 3 crisp bullet takeaways (plain text, no JSON).`;

  const { text, sources } = await callGeminiWithSearch(prompt);
  return {
    answer: text.trim(),
    sources,
  };
}

function parseDataUrlToInlinePart(dataUrl: string): Record<string, unknown> | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return {
    inline_data: {
      mime_type: match[1],
      data: match[2],
    },
  };
}

export async function evaluateCoachStepWork(params: {
  goal: string;
  step: CoachStep;
}): Promise<CoachStepEvaluation> {
  const { goal, step } = params;
  const effectiveInputs = getEffectiveStepInputs(step);
  const formattedInputs = effectiveInputs
    .map((inp) => formatStepInputForNotes(inp))
    .filter(Boolean);

  const imageParts: Array<Record<string, unknown>> = [];
  for (const inp of effectiveInputs) {
    if (inp.type === 'image' && inp.imageValue?.dataUrl && imageParts.length < 2) {
      const part = parseDataUrlToInlinePart(inp.imageValue.dataUrl);
      if (part) imageParts.push(part);
    }
  }

  const rubricGuide = ACADEMIC_RUBRIC_CRITERIA.map(
    (c) => `- id: "${c.id}" | label: "${c.label}" (0-${c.maxScore} pts): ${c.description}`,
  ).join('\n');

  const checklistSummary =
    step.checklist.length > 0
      ? step.checklist
          .map((item, idx) => `- [${step.checkedItems.includes(idx) ? 'x' : ' '}] ${item}`)
          .join('\n')
      : '(No checklist items)';

  const submittedWork = [
    formattedInputs.length > 0
      ? `Deliverable Inputs:\n${formattedInputs.join('\n\n')}`
      : 'Deliverable Inputs: (None filled in yet)',
    step.notes?.trim() ? `Extra Step Notes:\n${step.notes.trim()}` : '',
    imageParts.length > 0 ? `(${imageParts.length} uploaded image attachment(s) included for visual review.)` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const prompt = `You are a constructive, rigorous evaluator reviewing a user's completed project step.
Evaluate the user's work using a 100-point rubric modeled on publicly shared university and business-school planning rubric principles (clarity, evidence, scope, completeness, and actionability). Be fair, honest, and specific—do not inflate scores when inputs are blank, vague, or missing concrete details.

Overall Goal: "${goal.trim()}"
Step Title: "${step.title}"
Step Instructions: ${step.summary}

Action Checklist Progress:
${checklistSummary}

User's Submitted Work:
${submittedWork}

Score each of these 5 criteria from 0 to 20 (integer):
${rubricGuide}

Provide:
- summary: 2 concise, encouraging, honest sentences explaining the overall numeric score.
- criteria: array of all 5 criteria in the exact order above (id, label, score 0-20, maxScore 20, feedback in 1 crisp sentence tied to the user's actual text/tables/images).
- strengths: 1 to 3 concrete strengths found in the submitted work.
- improvements: 2 to 3 specific, actionable edits that would raise the score toward 90+.`;

  const raw = await callGeminiStructured<{
    summary?: string;
    criteria?: Array<{
      id?: string;
      label?: string;
      score?: number;
      maxScore?: number;
      feedback?: string;
    }>;
    strengths?: string[];
    improvements?: string[];
  }>(
    prompt,
    {
      type: 'OBJECT',
      properties: {
        summary: { type: 'STRING' },
        criteria: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              id: { type: 'STRING' },
              label: { type: 'STRING' },
              score: { type: 'INTEGER' },
              maxScore: { type: 'INTEGER' },
              feedback: { type: 'STRING' },
            },
            required: ['id', 'label', 'score', 'maxScore', 'feedback'],
          },
        },
        strengths: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
        improvements: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
      },
      required: ['summary', 'criteria', 'strengths', 'improvements'],
    },
    imageParts,
  );

  const byId = new Map<string, { score?: number; feedback?: string }>();
  for (const c of raw.criteria ?? []) {
    if (c?.id) {
      byId.set(c.id.trim().toLowerCase(), { score: c.score, feedback: c.feedback });
    }
  }

  const normalizedCriteria: CoachEvaluationCriterion[] = ACADEMIC_RUBRIC_CRITERIA.map((def, idx) => {
    const matched = byId.get(def.id) ?? raw.criteria?.[idx];
    const score = Math.max(
      0,
      Math.min(def.maxScore, Math.round(Number(matched?.score) || 0)),
    );
    return {
      id: def.id,
      label: def.label,
      score,
      maxScore: def.maxScore,
      feedback:
        typeof matched?.feedback === 'string' && matched.feedback.trim()
          ? matched.feedback.trim()
          : def.description,
    };
  });

  const overallScore = normalizedCriteria.reduce((sum, c) => sum + c.score, 0);

  return {
    mode: 'ai',
    overallScore,
    summary:
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : `Scored ${overallScore}/100 across 5 academic-style planning criteria.`,
    criteria: normalizedCriteria,
    strengths: Array.isArray(raw.strengths)
      ? raw.strengths.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 4)
      : [],
    improvements: Array.isArray(raw.improvements)
      ? raw.improvements.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 4)
      : [],
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Evaluates a single task input card against its 3-criterion mini rubric.
 */
export async function evaluateCoachInputItem(params: {
  goal: string;
  step: CoachStep;
  input: CoachStepInput;
}): Promise<CoachMiniRubric> {
  const { goal, step, input } = params;
  const rubric = inferMiniRubricForInput(input);
  const formatted = formatStepInputForNotes(input) || '(Empty — no answer provided yet)';

  const imageParts: Array<Record<string, unknown>> = [];
  if (input.type === 'image' && input.imageValue?.dataUrl) {
    const part = parseDataUrlToInlinePart(input.imageValue.dataUrl);
    if (part) imageParts.push(part);
  }

  const criteriaLines = rubric.criteria
    .map((c, idx) => `${idx}: "${c.label}"${c.tip ? ` (hint: ${c.tip})` : ''}`)
    .join('\n');

  const prompt = `You are a constructive coach checking one specific project task deliverable against its mini rubric.
Be fair and honest—do not mark a criterion as met if the answer is blank, vague, or missing key specifics.

Overall Goal: "${goal.trim()}"
Step: "${step.title}"
Task / Input Section: "${input.label}"
Task Instruction: ${input.prompt || step.summary}

User's Answer:
${formatted}

Mini Rubric Criteria (return met: true/false for each index):
${criteriaLines}

Respond with JSON containing:
- score: integer 0-100 reflecting overall quality of this single answer
- metFlags: boolean array matching the criteria order above
- feedback: 1 to 2 crisp, encouraging sentences with the single best improvement to make next.`;

  const raw = await callGeminiStructured<{
    score?: number;
    metFlags?: boolean[];
    feedback?: string;
  }>(
    prompt,
    {
      type: 'OBJECT',
      properties: {
        score: { type: 'INTEGER' },
        metFlags: {
          type: 'ARRAY',
          items: { type: 'BOOLEAN' },
        },
        feedback: { type: 'STRING' },
      },
      required: ['score', 'metFlags', 'feedback'],
    },
    imageParts,
  );

  const updatedCriteria = rubric.criteria.map((c, idx) => ({
    ...c,
    met: Boolean(raw.metFlags?.[idx]),
  }));
  const clampedScore = Math.max(0, Math.min(100, Math.round(Number(raw.score) || 0)));

  return {
    criteria: updatedCriteria,
    score: clampedScore,
    mode: 'ai',
    aiFeedback:
      typeof raw.feedback === 'string' && raw.feedback.trim()
        ? raw.feedback.trim()
        : `Scored ${clampedScore}/100 on this task.`,
    evaluatedAt: new Date().toISOString(),
  };
}



