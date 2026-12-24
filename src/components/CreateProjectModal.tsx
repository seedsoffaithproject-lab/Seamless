import { useMemo, useState, type FormEvent } from 'react';
import { Folder, Wallet, X } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_META,
  PROJECT_STATUSES,
  createDefaultBudget,
  createDefaultPresetDetails,
} from '../constants/categories';
import type {
  PresetDetailsByCategory,
  Project,
  ProjectCategory,
  ProjectFolder,
  ProjectStatus,
  ShareMember,
  ShareRole,
  TeamMember,
} from '../types/project';
import { flattenFolderTree } from '../utils/folderTree';
import { findAutoShareFolder } from '../utils/sharing';
import { CategoryIcon } from './CategoryIcon';
import { PresetDetailsFields } from './PresetDetailsFields';
import { SharingEditor, type SharingChoice } from './SharingEditor';

interface CreateProjectModalProps {
  folders: ProjectFolder[];
  teamMembers: TeamMember[];
  defaultFolderId?: string | null;
  onClose: () => void;
  onCreate: (project: Project) => void;
  onAddTeamMember: (name: string, email: string, defaultRole: ShareRole) => TeamMember;
  onDeleteTeamMember: (memberId: string) => void;
}

export function CreateProjectModal({
  folders,
  teamMembers,
  defaultFolderId,
  onClose,
  onCreate,
  onAddTeamMember,
  onDeleteTeamMember,
}: CreateProjectModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Project');
  const [status, setStatus] = useState<ProjectStatus>('Planning');
  const [selectedFolderId, setSelectedFolderId] = useState<string>(() =>
    defaultFolderId && defaultFolderId !== 'ALL' && defaultFolderId !== 'UNFILED'
      ? defaultFolderId
      : '',
  );
  const [budgetEnabled, setBudgetEnabled] = useState(false);
  const [totalBudgetInput, setTotalBudgetInput] = useState('');
  const [presetDetails, setPresetDetails] = useState<PresetDetailsByCategory>(() =>
    createDefaultPresetDetails('Project'),
  );
  const [error, setError] = useState('');
  const [sharingChoice, setSharingChoice] = useState<SharingChoice>(null);
  const [shareMembers, setShareMembers] = useState<ShareMember[]>([]);
  const [sharingError, setSharingError] = useState('');

  const parentAutoShareFolder = useMemo(
    () => findAutoShareFolder(folders, selectedFolderId || null),
    [folders, selectedFolderId],
  );

  const handleCategoryChange = (nextCategory: ProjectCategory) => {
    setCategory(nextCategory);
    setPresetDetails(createDefaultPresetDetails(nextCategory));
  };

  const handleFolderSelect = (nextFolderId: string) => {
    setSelectedFolderId(nextFolderId);
    const nextAuto = findAutoShareFolder(folders, nextFolderId || null);
    if (!nextAuto && sharingChoice === 'inherit') {
      setSharingChoice(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a project title.');
      return;
    }
    if (!sharingChoice) {
      setSharingError('Please select a sharing preference before creating this project.');
      return;
    }
    if (sharingChoice === 'team' && shareMembers.length === 0) {
      setSharingError('Add or select at least one teammate, or choose Only Me (Private).');
      return;
    }

    const parsedBudget = Number(totalBudgetInput);
    const totalBudget =
      budgetEnabled && Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 0;

    const now = new Date().toISOString();
    const newProject: Project = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      category,
      status,
      folderId: selectedFolderId || null,
      presetDetails,
      budget: createDefaultBudget(budgetEnabled, totalBudget),
      files: [],
      sharing: {
        mode: sharingChoice,
        members: sharingChoice === 'team' ? shareMembers : [],
      },
      tasks: [],
      createdAt: now,
      updatedAt: now,
    };

    onCreate(newProject);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="create-project-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Create New Project
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose a workflow category, folder, and optional budget tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Project Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. Q2 Partner Conference or Brand Refresh"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20"
              />
              {error && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{error}</p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="create-project-folder"
                className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                <Folder className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Folder</span>
              </label>
              <select
                id="create-project-folder"
                value={selectedFolderId}
                onChange={(e) => handleFolderSelect(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20"
              >
                <option value="">Unfiled (None)</option>
                {flattenFolderTree(folders).map(({ folder, depth }) => (
                  <option key={folder.id} value={folder.id}>
                    {depth > 0 ? `${'  '.repeat(depth)}└ ` : ''}
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Workflow Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CATEGORIES.map((cat) => {
                const meta = CATEGORY_META[cat];
                const isSelected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? `${meta.bgTint} ${meta.borderAccent} ${meta.textAccent}`
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50'
                    }`}
                  >
                    <CategoryIcon category={cat} className="w-4 h-4 shrink-0" />
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {CATEGORY_META[category].description}
            </p>
          </div>

          {/* Optional Budget Tracker Toggle */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Wallet className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Enable Budget Tracker
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Track estimated vs. actual expenses, paid status, and AI cost estimates.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={budgetEnabled}
                aria-label="Enable Budget Tracker"
                onClick={() => setBudgetEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  budgetEnabled
                    ? 'bg-slate-900 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    budgetEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {budgetEnabled && (
              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Optional Total Budget ($)
                </label>
                <div className="relative max-w-xs">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-mono">
                    $
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={totalBudgetInput}
                    onChange={(e) => setTotalBudgetInput(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 pl-7 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {category} Preset Details
              </h3>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Optional — can also be auto-filled with AI later
              </span>
            </div>
            <PresetDetailsFields
              category={category}
              details={presetDetails}
              onChange={setPresetDetails}
            />
          </div>

          {/* Required Team Sharing Selection */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <SharingEditor
              kind="project"
              choice={sharingChoice}
              members={shareMembers}
              parentAutoShareFolder={parentAutoShareFolder}
              teamMembers={teamMembers}
              error={sharingError}
              onChangeChoice={(next) => {
                setSharingChoice(next);
                if (sharingError) setSharingError('');
              }}
              onChangeMembers={(next) => {
                setShareMembers(next);
                if (sharingError) setSharingError('');
              }}
              onAddTeamMember={onAddTeamMember}
              onDeleteTeamMember={onDeleteTeamMember}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
