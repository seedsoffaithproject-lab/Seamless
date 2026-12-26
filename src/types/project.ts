export type ProjectCategory = 'Event' | 'Creative' | 'Project' | 'Task' | 'Other';

export type ProjectStatus = 'Planning' | 'In Progress' | 'On Hold' | 'Completed';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type FolderColor = 'slate' | 'blue' | 'purple' | 'rose' | 'emerald' | 'amber';

export type ShareRole = 'viewer' | 'editor';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  defaultRole: ShareRole;
}

export interface ShareMember {
  id: string;
  name: string;
  email: string;
  role: ShareRole;
}

export interface FolderSharingSettings {
  mode: 'private' | 'team';
  autoShareChildren: boolean;
  members: ShareMember[];
}

export interface ProjectSharingSettings {
  mode: 'private' | 'team' | 'inherit';
  members: ShareMember[];
}

export interface ProjectFolder {
  id: string;
  name: string;
  color: FolderColor;
  parentId?: string | null;
  sharing?: FolderSharingSettings;
  createdAt: string;
  cloudOwnerId?: string;
  cloudOwnerName?: string;
  cloudRole?: 'owner' | 'editor' | 'viewer';
}

export interface ProjectFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export type ProjectLinkTag = 'Doc' | 'Design' | 'Vendor' | 'Reference' | 'Repo' | 'Other';

export interface ProjectLink {
  id: string;
  label: string;
  url: string;
  tag: ProjectLinkTag;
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
  subtasks?: Subtask[];
  coachStepId?: string;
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
  supplies?: ProjectSupplies;
  tasks: ProjectTask[];
  notesContent?: string;
  links?: ProjectLink[];
  files?: ProjectFileMeta[];
  sharing?: ProjectSharingSettings;
  createdAt: string;
  updatedAt: string;
  lastRisks?: PreMortemRisk[];
  cloudOwnerId?: string;
  cloudOwnerName?: string;
  cloudRole?: 'owner' | 'editor' | 'viewer';
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description?: string;
  category: ProjectCategory;
  presetDetails: PresetDetailsByCategory;
  budgetEnabled: boolean;
  totalBudget: number;
  budgetItems: Array<{
    name: string;
    category: string;
    estimatedCost: number;
  }>;
  tasks: Array<{
    title: string;
    priority: TaskPriority;
    estimatedTime: string;
    notes: string;
    subtasks?: string[];
  }>;
  notesContent?: string;
  links?: ProjectLink[];
  suppliesEnabled?: boolean;
  suppliesItems?: Array<{
    name: string;
    quantity: string;
    category: string;
    notes: string;
    estimatedCost?: number;
  }>;
  createdAt: string;
  isBuiltIn?: boolean;
}

export interface TrashedProject {
  kind: 'project';
  id: string;
  deletedAt: string;
  project: Project;
}

export interface TrashedTask {
  kind: 'task';
  id: string;
  deletedAt: string;
  projectId: string;
  projectTitle: string;
  task: ProjectTask;
}

export type TrashEntry = TrashedProject | TrashedTask;

export type DashboardView =
  | 'projects'
  | 'today'
  | 'calendar'
  | 'brainstorm'
  | 'coach'
  | 'templates'
  | 'trash';

export type SupplyStatus = 'needed' | 'ordered' | 'have';

export interface SupplyItem {
  id: string;
  name: string;
  quantity: string;
  category: string;
  status: SupplyStatus;
  notes: string;
  estimatedCost?: number;
}

export interface ProjectSupplies {
  enabled: boolean;
  items: SupplyItem[];
}

export type WhiteboardTool =
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'text'
  | 'sticky'
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'line'
  | 'arrow';

export type WhiteboardBackground = 'dots' | 'grid' | 'blank';

export interface WhiteboardPoint {
  x: number;
  y: number;
}

export type WhiteboardElement =
  | {
      id: string;
      type: 'pen' | 'highlighter';
      points: WhiteboardPoint[];
      color: string;
      strokeWidth: number;
    }
  | {
      id: string;
      type: 'rect' | 'ellipse' | 'diamond' | 'triangle';
      x: number;
      y: number;
      width: number;
      height: number;
      color: string;
      fillColor: string;
      strokeWidth: number;
      label?: string;
    }
  | {
      id: string;
      type: 'line' | 'arrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      strokeWidth: number;
    }
  | {
      id: string;
      type: 'text';
      x: number;
      y: number;
      width: number;
      height: number;
      text: string;
      color: string;
      fontSize: number;
    }
  | {
      id: string;
      type: 'sticky';
      x: number;
      y: number;
      width: number;
      height: number;
      text: string;
      fillColor: string;
      color: string;
    };

export interface WhiteboardBoard {
  id: string;
  title: string;
  projectId?: string | null;
  background: WhiteboardBackground;
  elements: WhiteboardElement[];
  createdAt: string;
  updatedAt: string;
}

export type CoachMode = 'ai' | 'offline';

export type CoachDepth = 'quick' | 'balanced' | 'deep';

export interface CoachSource {
  title: string;
  url: string;
}

export interface CoachFollowUp {
  id: string;
  question: string;
  answer: string;
  sources: CoachSource[];
  createdAt: string;
}

export interface CoachBriefInputs {
  objectiveStatement: string;
  measurableOutcomes: string;
  nonGoals: string;
  constraints?: string;
}

export type CoachStepInputType = 'text' | 'table' | 'image' | 'link' | 'checklist';

export interface CoachStepInputTable {
  columns: string[];
  rows: string[][];
}

export interface CoachStepInputImage {
  dataUrl: string;
  caption?: string;
  fileName?: string;
}

export interface CoachMiniRubricCriterion {
  id: string;
  label: string;
  met: boolean;
  tip?: string;
}

export interface CoachMiniRubric {
  criteria: CoachMiniRubricCriterion[];
  score?: number; // 0-100
  mode?: 'self' | 'ai';
  aiFeedback?: string;
  evaluatedAt?: string;
}

export interface CoachStepInput {
  id: string;
  type: CoachStepInputType;
  label: string;
  prompt?: string;
  example?: string;
  checklistItemIndex?: number;
  miniRubric?: CoachMiniRubric;
  textValue?: string;
  tableValue?: CoachStepInputTable;
  imageValue?: CoachStepInputImage;
  linkUrl?: string;
  linkLabel?: string;
  checklistValue?: Array<{ id: string; text: string; done: boolean }>;
}

export interface CoachEvaluationCriterion {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface CoachStepEvaluation {
  mode: 'ai' | 'self';
  overallScore: number;
  summary: string;
  criteria: CoachEvaluationCriterion[];
  strengths: string[];
  improvements: string[];
  evaluatedAt: string;
}

export interface CoachStep {
  id: string;
  title: string;
  phase?: string;
  summary: string;
  checklist: string[];
  checkedItems: number[];
  proTip: string;
  pitfall?: string;
  examples?: string[];
  estimatedTime: string;
  priority: TaskPriority;
  suggestedDueDays?: number;
  completed: boolean;
  notes?: string;
  inputs?: CoachStepInput[];
  dismissedChecklistIndices?: number[];
  evaluation?: CoachStepEvaluation;
  followUps?: CoachFollowUp[];
}

export interface CoachSession {
  id: string;
  mode: CoachMode;
  goal: string;
  category: ProjectCategory;
  summary: string;
  keyTakeaways: string[];
  watchOuts: string[];
  steps: CoachStep[];
  sources: CoachSource[];
  searchQueries: string[];
  currentStepIndex: number;
  linkedProjectId?: string;
  inputs?: CoachBriefInputs;
  createdAt: string;
  updatedAt: string;
  playbookTitle?: string;
}

export interface OfflinePlaybook {
  id: string;
  title: string;
  category: ProjectCategory;
  description: string;
  timeframeLabel: string;
  keywords: string[];
  summary: string;
  keyTakeaways: string[];
  watchOuts: string[];
  steps: Array<{
    title: string;
    phase?: string;
    summary: string;
    checklist: string[];
    proTip: string;
    pitfall?: string;
    estimatedTime: string;
    priority: TaskPriority;
    suggestedDueDays: number;
  }>;
  isCustom?: boolean;
}

