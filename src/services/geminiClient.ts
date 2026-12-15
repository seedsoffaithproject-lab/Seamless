import type {
  CrossProjectConflict,
  PreMortemRisk,
  Project,
  ProjectCategory,
  SidekickPayload,
  TaskRecommendation,
} from '../types/project';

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
            parts: [{ text: prompt }],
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
