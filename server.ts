import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-2.5-flash';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getCategorySchemaGuide(category: string): string {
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
    default:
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

function buildPresetResponseSchema(category: string) {
  switch (category) {
    case 'Event':
      return {
        type: Type.OBJECT,
        properties: {
          eventDateTime: { type: Type.STRING },
          venueLocation: { type: Type.STRING },
          estimatedGuestCount: { type: Type.STRING },
          themeDressCode: { type: Type.STRING },
          keyVendorsContacts: { type: Type.STRING },
        },
      };
    case 'Creative':
      return {
        type: Type.OBJECT,
        properties: {
          mediumFormat: { type: Type.STRING },
          targetAudiencePlatform: { type: Type.STRING },
          moodAestheticKeywords: { type: Type.STRING },
          deliverableSpecsDimensions: { type: Type.STRING },
          hardPublishingDeadline: { type: Type.STRING },
        },
      };
    case 'Project':
      return {
        type: Type.OBJECT,
        properties: {
          objectiveScopeSummary: { type: Type.STRING },
          startDate: { type: Type.STRING },
          targetLaunchDate: { type: Type.STRING },
          leadOwnerStakeholders: { type: Type.STRING },
          primarySuccessMetric: { type: Type.STRING },
          riskLevel: { type: Type.STRING },
        },
      };
    case 'Task':
      return {
        type: Type.OBJECT,
        properties: {
          priorityLevel: { type: Type.STRING },
          dueDateTime: { type: Type.STRING },
          estimatedTimeHours: { type: Type.STRING },
          contextLocation: { type: Type.STRING },
          blockingPrerequisiteNotes: { type: Type.STRING },
        },
      };
    case 'Other':
    default:
      return {
        type: Type.OBJECT,
        properties: {
          generalGoalPurpose: { type: Type.STRING },
          targetCompletionDate: { type: Type.STRING },
          customField1Label: { type: Type.STRING },
          customField1Value: { type: Type.STRING },
          customField2Label: { type: Type.STRING },
          customField2Value: { type: Type.STRING },
          freeformNotes: { type: Type.STRING },
        },
      };
  }
}

function buildSidekickSchema(category: string) {
  switch (category) {
    case 'Event':
      return {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          summary: { type: Type.STRING },
          timeline: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timeSlot: { type: Type.STRING, description: 'e.g. 08:00 AM - 08:30 AM' },
                segment: { type: Type.STRING },
                owner: { type: Type.STRING },
                details: { type: Type.STRING },
              },
              required: ['timeSlot', 'segment', 'owner', 'details'],
            },
          },
          vendorChecklist: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['headline', 'summary', 'timeline', 'vendorChecklist'],
      };
    case 'Creative':
      return {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          summary: { type: Type.STRING },
          titleIdeas: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          hooksAndConcepts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                conceptTitle: { type: Type.STRING },
                hook: { type: Type.STRING },
                visualDirection: { type: Type.STRING },
              },
              required: ['conceptTitle', 'hook', 'visualDirection'],
            },
          },
          outlineBeats: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['headline', 'summary', 'titleIdeas', 'hooksAndConcepts', 'outlineBeats'],
      };
    case 'Project':
      return {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          statusBadge: { type: Type.STRING, description: 'On Track, At Risk, or Needs Attention' },
          executiveSummary: { type: Type.STRING },
          completedHighlights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          upcomingMilestones: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          risksAndAsks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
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
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          summary: { type: Type.STRING },
          microSteps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                stepNumber: { type: Type.INTEGER },
                action: { type: Type.STRING },
                duration: { type: Type.STRING, description: 'e.g. 5 mins' },
                frictionBuster: { type: Type.STRING },
              },
              required: ['stepNumber', 'action', 'duration', 'frictionBuster'],
            },
          },
        },
        required: ['headline', 'summary', 'microSteps'],
      };
    case 'Other':
    default:
      return {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          summary: { type: Type.STRING },
          suggestedMilestones: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['title', 'rationale'],
            },
          },
          suggestedCustomFields: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                suggestedValue: { type: Type.STRING },
                whyUseful: { type: Type.STRING },
              },
              required: ['label', 'suggestedValue', 'whyUseful'],
            },
          },
        },
        required: ['headline', 'summary', 'suggestedMilestones', 'suggestedCustomFields'],
      };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/ai/auto-populate', async (req, res) => {
    try {
      const { title, category, currentDetails, currentTasks, budget, notesInput } = req.body ?? {};
      if (!notesInput || typeof notesInput !== 'string' || !notesInput.trim()) {
        res.status(400).json({ error: 'Please provide notes or a goal to auto-populate.' });
        return;
      }

      const ai = getGeminiClient();
      const todayIso = new Date().toISOString().slice(0, 10);
      const budgetEnabled = Boolean(budget?.enabled);

      const prompt = `You are an expert operations and project planner for NexusPlan AI.
Today's date is ${todayIso}.

Project Title: ${String(title || 'Untitled Project')}
Project Category: ${String(category || 'Project')}

Current Preset Details (some fields may already be filled, others are empty):
${JSON.stringify(currentDetails || {}, null, 2)}

Existing Tasks (${Array.isArray(currentTasks) ? currentTasks.length : 0}):
${JSON.stringify((currentTasks || []).map((t: { title?: string }) => t.title).slice(0, 15))}

Budget Tracking Enabled: ${budgetEnabled ? 'YES' : 'NO'}
${budgetEnabled ? `Current Budget State: ${JSON.stringify(budget)}` : ''}

User Rough Notes / Goal:
"""
${notesInput.trim()}
"""

Instructions:
1. Analyze the user's rough notes and the project category (${String(category)}).
2. ${getCategorySchemaGuide(String(category))}
   Populate ONLY missing or empty preset detail fields with smart, realistic, concrete values inferred from the notes (or practical defaults anchored after ${todayIso}). For fields that already have non-empty values in Current Preset Details, preserve or return empty string so existing user entries are respected.
3. Generate between 5 and 8 concrete, actionable, non-duplicate tasks tailored specifically to this "${String(category)}" workflow.
   - Each task must have a clear action-oriented title, a realistic YYYY-MM-DD dueDate, a priority ("Low", "Medium", "High", or "Urgent"), an estimatedTime string (e.g. "30m", "1.5h", "3h"), and helpful execution notes.
${
  budgetEnabled
    ? `4. Because Budget Tracking is enabled, ALSO suggest 3 to 5 realistic initial budget line items (name, category, estimatedCost as a positive number) and a suggestedTotalBudget (number) inferred from the notes and project scale.`
    : `4. Budget Tracking is disabled; return an empty budgetItems array and 0 for suggestedTotalBudget.`
}`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              presetDetails: buildPresetResponseSchema(String(category)),
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    dueDate: { type: Type.STRING, description: 'YYYY-MM-DD format' },
                    priority: { type: Type.STRING, description: 'One of Low, Medium, High, Urgent' },
                    estimatedTime: { type: Type.STRING, description: 'e.g. 45m, 2h' },
                    notes: { type: Type.STRING },
                  },
                  required: ['title', 'dueDate', 'priority', 'estimatedTime', 'notes'],
                },
              },
              suggestedTotalBudget: { type: Type.NUMBER },
              budgetItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    estimatedCost: { type: Type.NUMBER },
                  },
                  required: ['name', 'category', 'estimatedCost'],
                },
              },
            },
            required: ['presetDetails', 'tasks', 'suggestedTotalBudget', 'budgetItems'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to auto-populate project plan.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/estimate-budget', async (req, res) => {
    try {
      const { title, category, presetDetails, tasks, currentBudget } = req.body ?? {};
      if (!title || !category) {
        res.status(400).json({ error: 'Project title and category are required.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = `You are an expert financial and production estimator for NexusPlan AI.

Project Title: ${String(title)}
Category: ${String(category)}

Preset Details:
${JSON.stringify(presetDetails || {}, null, 2)}

Tasks (${Array.isArray(tasks) ? tasks.length : 0}):
${JSON.stringify((tasks || []).map((t: { title?: string }) => t.title).slice(0, 20))}

Current Total Budget Cap ($): ${Number(currentBudget?.totalBudget || 0)}
Existing Line Items (${Array.isArray(currentBudget?.items) ? currentBudget.items.length : 0}):
${JSON.stringify((currentBudget?.items || []).map((i: { name?: string }) => i.name))}

Instructions:
Suggest 4 to 6 realistic, distinct expense line items tailored to this "${String(category)}" plan and its preset details (avoid duplicating existing line items).
For each item provide:
- name: clear expense item name
- category: short expense tag (e.g. "Venue", "Catering", "AV & Tech", "Production", "Talent", "Software", "Marketing", "Contingency")
- estimatedCost: realistic positive dollar amount (number)
Also provide suggestedTotalBudget (number) if the user hasn't set a budget cap yet or needs a benchmark.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTotalBudget: { type: Type.NUMBER },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    estimatedCost: { type: Type.NUMBER },
                  },
                  required: ['name', 'category', 'estimatedCost'],
                },
              },
            },
            required: ['suggestedTotalBudget', 'items'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to estimate budget items.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/pre-mortem', async (req, res) => {
    try {
      const { title, category, presetDetails, tasks, budget } = req.body ?? {};
      if (!title || !category) {
        res.status(400).json({ error: 'Project title and category are required.' });
        return;
      }

      const ai = getGeminiClient();
      const todayIso = new Date().toISOString().slice(0, 10);

      const budgetContext = budget?.enabled
        ? `Budget Tracking Enabled: Total Budget $${Number(budget.totalBudget || 0)}, Line Items: ${JSON.stringify(budget.items || [])}`
        : 'Budget Tracking: Not enabled';

      const prompt = `You are conducting a sharp Pre-Mortem Risk Analysis for a "${String(category)}" plan in NexusPlan AI.
Today's date is ${todayIso}.

Project Title: ${String(title)}
Category: ${String(category)}

Preset Details:
${JSON.stringify(presetDetails || {}, null, 2)}

${budgetContext}

Current Tasks (${Array.isArray(tasks) ? tasks.length : 0}):
${JSON.stringify(tasks || [], null, 2)}

Instructions:
Identify exactly 3 high-signal potential bottlenecks, cost overrun risks (when budget tracking is enabled), or blind spots specific to this "${String(category)}" plan based on the details, budget status, and tasks above.
For each of the 3 risks, provide:
- title: short, concrete risk title
- severity: "High", "Medium", or "Low"
- blindSpot: 1-2 sentence explanation of why this could derail this specific project
- mitigation: concrete preventive action that could immediately be added as a task`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              risks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    severity: { type: Type.STRING, description: 'High, Medium, or Low' },
                    blindSpot: { type: Type.STRING },
                    mitigation: { type: Type.STRING },
                  },
                  required: ['title', 'severity', 'blindSpot', 'mitigation'],
                },
              },
            },
            required: ['risks'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to run pre-mortem risk analysis.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/recommend-task', async (req, res) => {
    try {
      const { contextInput, projects } = req.body ?? {};
      if (!contextInput || typeof contextInput !== 'string' || !contextInput.trim()) {
        res.status(400).json({ error: 'Describe your time available, energy level, or context.' });
        return;
      }
      if (!Array.isArray(projects) || projects.length === 0) {
        res.status(400).json({ error: 'No active projects available to scan.' });
        return;
      }

      const candidateTasks = projects
        .filter((p: { status?: string }) => p.status !== 'Completed')
        .flatMap((p: { id: string; title: string; category: string; status: string; tasks?: Array<{ id: string; title: string; status: string; priority: string; dueDate: string; estimatedTime?: string; notes?: string }> }) =>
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
        res.status(400).json({ error: 'All tasks across your active projects are already completed!' });
        return;
      }

      const ai = getGeminiClient();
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

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              projectId: { type: Type.STRING },
              projectTitle: { type: Type.STRING },
              taskId: { type: Type.STRING },
              taskTitle: { type: Type.STRING },
              estimatedTime: { type: Type.STRING },
              priority: { type: Type.STRING },
              reason: { type: Type.STRING, description: '2 concise sentences explaining why this task fits best right now.' },
              quickStartTip: { type: Type.STRING, description: 'One concrete immediate action to begin in under 60 seconds.' },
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
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to recommend a task.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/detect-conflicts', async (req, res) => {
    try {
      const { projects } = req.body ?? {};
      if (!Array.isArray(projects) || projects.length < 2) {
        res.json({ hasConflicts: false, conflicts: [] });
        return;
      }

      const ai = getGeminiClient();
      const todayIso = new Date().toISOString().slice(0, 10);

      const snapshot = projects
        .filter((p: { status?: string }) => p.status !== 'Completed')
        .map((p: { id: string; title: string; category: string; status: string; presetDetails: unknown; tasks?: Array<{ title: string; dueDate: string; priority: string; status: string; estimatedTime?: string }> }) => ({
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

      if (snapshot.length < 2) {
        res.json({ hasConflicts: false, conflicts: [] });
        return;
      }

      const prompt = `You are a cross-project schedule and capacity analyst.
Today's date is ${todayIso}.

Active Projects Snapshot:
${JSON.stringify(snapshot, null, 2)}

Instructions:
Analyze deadlines, event dates, hard publishing deadlines, target launch dates, and upcoming high-priority task clusters across DIFFERENT projects.
Detect genuine scheduling collisions, same-week deadline pile-ups (e.g., an Event date colliding with a Creative hard deadline or multiple Urgent/High deliverables in the same 3-5 day window), or overloaded weeks.
Only report real, concrete collisions supported by the dates in the data. If dates are well-spaced with no meaningful collision, set hasConflicts to false and return an empty array. Return at most 3 high-signal conflicts.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hasConflicts: { type: Type.BOOLEAN },
              conflicts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    severity: { type: Type.STRING, description: 'High or Medium' },
                    involvedProjects: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    timeframe: { type: Type.STRING },
                    description: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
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
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to detect cross-project conflicts.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/category-sidekick', async (req, res) => {
    try {
      const { title, category, status, presetDetails, tasks, budget } = req.body ?? {};
      if (!title || !category) {
        res.status(400).json({ error: 'Project title and category are required.' });
        return;
      }

      const ai = getGeminiClient();
      const todayIso = new Date().toISOString().slice(0, 10);

      let taskDirective = '';
      switch (category) {
        case 'Event':
          taskDirective = `Generate a practical, minute-by-minute "Run-of-Show" event day timeline and a concrete vendor & logistics checklist grounded in the venue, guest count, theme/dress code, vendors, budget (if enabled), and tasks provided.`;
          break;
        case 'Creative':
          taskDirective = `Act as a "Creative Brief & Hook Polisher": generate 4 punchy title ideas, 3 distinct creative concepts/hooks with visual direction matching the mood/aesthetic keywords and target audience/platform, and structured outline/shot beats.`;
          break;
        case 'Project':
          taskDirective = `Draft a crisp, executive-ready "Stakeholder Update" summarizing completed work, upcoming milestones, budget health (if budget tracking is enabled), overall status health, and key risks or asks.`;
          break;
        case 'Task':
          taskDirective = `Act as a "5-Minute Micro-Step Breaker": break this task/deliverable into 5 to 7 tiny, ultra-low-friction 5-minute starter steps to defeat procrastination and build instant momentum.`;
          break;
        case 'Other':
        default:
          taskDirective = `Act as a "Custom Structure Advisor": analyze the general goal, custom fields, and notes to propose 3 concrete milestones and 3 tailored custom tracking fields that elevate clarity.`;
          break;
      }

      const budgetContext = budget?.enabled
        ? `Budget Tracking Enabled: Total Budget $${Number(budget.totalBudget || 0)}, Items: ${JSON.stringify(budget.items || [])}`
        : 'Budget Tracking: Not enabled';

      const prompt = `You are a specialized AI Sidekick in NexusPlan AI.
Today's date is ${todayIso}.

Project Title: ${String(title)}
Category: ${String(category)}
Status: ${String(status || 'Planning')}

Preset Details:
${JSON.stringify(presetDetails || {}, null, 2)}

${budgetContext}

Tasks (${Array.isArray(tasks) ? tasks.length : 0}):
${JSON.stringify(tasks || [], null, 2)}

Task:
${taskDirective}`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: buildSidekickSchema(String(category)),
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json({
        category: String(category),
        data: JSON.parse(rawText),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to run category AI sidekick.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NexusPlan AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
