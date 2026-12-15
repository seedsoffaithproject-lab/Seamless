export type ProjectCategory = 'Event' | 'Creative' | 'Project' | 'Task' | 'Other';

export type ProjectStatus = 'Planning' | 'In Progress' | 'On Hold' | 'Completed';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type FolderColor = 'slate' | 'blue' | 'purple' | 'rose' | 'emerald' | 'amber';

export interface ProjectFolder {
  id: string;
  name: string;
  color: FolderColor;
  createdAt: string;
}

export interface EventPresetDetails {
  eventDateTime: string;
  venueLocation: string;
  estimatedGuestCount: string;
  themeDressCode: string;
  keyVendorsContacts: string;
}

export interface CreativePresetDetails {
  mediumFormat: string;
  targetAudiencePlatform: string;
  moodAestheticKeywords: string;
  deliverableSpecsDimensions: string;
  hardPublishingDeadline: string;
}

export interface ProjectPresetDetails {
  objectiveScopeSummary: string;
  startDate: string;
  targetLaunchDate: string;
  leadOwnerStakeholders: string;
  primarySuccessMetric: string;
  riskLevel: 'Low' | 'Medium' | 'High';
}

export interface TaskPresetDetails {
  priorityLevel: TaskPriority;
  dueDateTime: string;
  estimatedTimeHours: string;
  contextLocation: string;
  blockingPrerequisiteNotes: string;
}

export interface OtherPresetDetails {
  generalGoalPurpose: string;
  targetCompletionDate: string;
  customField1Label: string;
  customField1Value: string;
  customField2Label: string;
  customField2Value: string;
  freeformNotes: string;
}

export type PresetDetailsByCategory =
  | EventPresetDetails
  | CreativePresetDetails
  | ProjectPresetDetails
  | TaskPresetDetails
  | OtherPresetDetails;

export interface BudgetItem {
  id: string;
  name: string;
  category: string;
  estimatedCost: number;
  actualCost: number;
  paid: boolean;
}

export interface ProjectBudget {
  enabled: boolean;
  totalBudget: number;
  items: BudgetItem[];
}

export interface ProjectTask {
  id: string;
  title: string;
  dueDate: string;
  priority: TaskPriority;
  estimatedTime: string;
  notes: string;
  status: TaskStatus;
  createdAt?: string;
}

export interface PreMortemRisk {
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  blindSpot: string;
  mitigation: string;
}

export interface TaskRecommendation {
  projectId: string;
  projectTitle: string;
  taskId: string;
  taskTitle: string;
  estimatedTime: string;
  priority: string;
  reason: string;
  quickStartTip: string;
}

export interface CrossProjectConflict {
  title: string;
  severity: 'High' | 'Medium' | string;
  involvedProjects: string[];
  timeframe: string;
  description: string;
  suggestion: string;
}

export interface EventSidekickData {
  headline: string;
  summary: string;
  timeline: Array<{
    timeSlot: string;
    segment: string;
    owner: string;
    details: string;
  }>;
  vendorChecklist: string[];
}

export interface CreativeSidekickData {
  headline: string;
  summary: string;
  titleIdeas: string[];
  hooksAndConcepts: Array<{
    conceptTitle: string;
    hook: string;
    visualDirection: string;
  }>;
  outlineBeats: string[];
}

export interface ProjectSidekickData {
  headline: string;
  statusBadge: string;
  executiveSummary: string;
  completedHighlights: string[];
  upcomingMilestones: string[];
  risksAndAsks: string[];
}

export interface TaskSidekickData {
  headline: string;
  summary: string;
  microSteps: Array<{
    stepNumber: number;
    action: string;
    duration: string;
    frictionBuster: string;
  }>;
}

export interface OtherSidekickData {
  headline: string;
  summary: string;
  suggestedMilestones: Array<{
    title: string;
    rationale: string;
  }>;
  suggestedCustomFields: Array<{
    label: string;
    suggestedValue: string;
    whyUseful: string;
  }>;
}

export type SidekickPayload =
  | { category: 'Event'; data: EventSidekickData }
  | { category: 'Creative'; data: CreativeSidekickData }
  | { category: 'Project'; data: ProjectSidekickData }
  | { category: 'Task'; data: TaskSidekickData }
  | { category: 'Other'; data: OtherSidekickData };

export interface Project {
  id: string;
  title: string;
  category: ProjectCategory;
  status: ProjectStatus;
  folderId?: string | null;
  presetDetails: PresetDetailsByCategory;
  budget: ProjectBudget;
  tasks: ProjectTask[];
  createdAt: string;
  updatedAt: string;
  lastRisks?: PreMortemRisk[];
}
