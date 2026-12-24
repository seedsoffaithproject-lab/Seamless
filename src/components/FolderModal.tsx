import { useMemo, useState, type FormEvent } from 'react';
import { Folder, X } from 'lucide-react';
import { FOLDER_COLORS, FOLDER_COLOR_META } from '../constants/categories';
import type {
  FolderColor,
  FolderSharingSettings,
  ProjectFolder,
  ShareMember,
  ShareRole,
  TeamMember,
} from '../types/project';
import { flattenFolderTree, getFolderSubtreeIds } from '../utils/folderTree';
import { SharingEditor, type SharingChoice } from './SharingEditor';

interface FolderModalProps {
  folders: ProjectFolder[];
  teamMembers: TeamMember[];
  initialFolder?: ProjectFolder | null;
  defaultParentId?: string | null;
  onClose: () => void;
  onSave: (
    name: string,
    color: FolderColor,
    parentId: string | null,
    sharing: FolderSharingSettings,
    existingId?: string,
  ) => void;
  onAddTeamMember: (name: string, email: string, defaultRole: ShareRole) => TeamMember;
  onDeleteTeamMember: (memberId: string) => void;
}

export function FolderModal({
  folders,
  teamMembers,
  initialFolder,
  defaultParentId,
  onClose,
  onSave,
  onAddTeamMember,
  onDeleteTeamMember,
}: FolderModalProps) {
  const [name, setName] = useState(initialFolder?.name ?? '');
  const [color, setColor] = useState<FolderColor>(initialFolder?.color ?? 'blue');
  const [parentId, setParentId] = useState<string>(
    initialFolder ? initialFolder.parentId || '' : defaultParentId || '',
  );
  const [sharingChoice, setSharingChoice] = useState<SharingChoice>(() =>
    initialFolder?.sharing ? initialFolder.sharing.mode : null,
  );
  const [shareMembers, setShareMembers] = useState<ShareMember[]>(
    () => initialFolder?.sharing?.members ?? [],
  );
  const [autoShareChildren, setAutoShareChildren] = useState<boolean>(() =>
    Boolean(initialFolder?.sharing?.autoShareChildren),
  );
  const [error, setError] = useState('');
  const [sharingError, setSharingError] = useState('');

  // Exclude self and descendants so a folder cannot be nested inside itself
  const validParents = useMemo(() => {
    const exclude = initialFolder ? getFolderSubtreeIds(folders, initialFolder.id) : undefined;
    return flattenFolderTree(folders, exclude);
  }, [folders, initialFolder]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a folder name.');
      return;
    }
    if (!sharingChoice) {
      setSharingError('Please select a sharing preference for this folder.');
      return;
    }
    if (sharingChoice === 'team' && shareMembers.length === 0) {
      setSharingError('Add or select at least one teammate, or choose Only Me (Private).');
      return;
    }

    const sharing: FolderSharingSettings = {
      mode: sharingChoice === 'team' ? 'team' : 'private',
      autoShareChildren: sharingChoice === 'team' ? autoShareChildren : false,
      members: sharingChoice === 'team' ? shareMembers : [],
    };
    onSave(trimmed, color, parentId || null, sharing, initialFolder?.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Folder className={`w-4 h-4 ${FOLDER_COLOR_META[color].iconText}`} />
            <h2
              id="folder-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {initialFolder ? 'Edit / Move Folder' : defaultParentId ? 'New Subfolder' : 'New Folder'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Folder Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Q1 Launches, Client Retainers, Personal"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20"
            />
            {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="folder-parent-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Location (Parent Folder)
            </label>
            <select
              id="folder-parent-select"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20"
            >
              <option value="">Top level (My Folders / Root)</option>
              {validParents.map(({ folder, depth }) => (
                <option key={folder.id} value={folder.id}>
                  {'\u00A0'.repeat(depth * 3)}{depth > 0 ? '└ ' : ''}{folder.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Color Tag
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FOLDER_COLORS.map((c) => {
                const cMeta = FOLDER_COLOR_META[c];
                const isSelected = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? `${cMeta.badgeClass} ring-2 ring-slate-900/10 dark:ring-white/15`
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${cMeta.swatch} shrink-0`} />
                    <span>{cMeta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <SharingEditor
              kind="folder"
              choice={sharingChoice}
              members={shareMembers}
              autoShareChildren={autoShareChildren}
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
              onChangeAutoShareChildren={setAutoShareChildren}
              onAddTeamMember={onAddTeamMember}
              onDeleteTeamMember={onDeleteTeamMember}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {initialFolder ? 'Save Folder' : 'Create Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
