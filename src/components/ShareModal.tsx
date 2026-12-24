import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  FolderSync,
  Info,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import type {
  FolderSharingSettings,
  Project,
  ProjectFolder,
  ProjectSharingSettings,
  ShareMember,
  ShareRole,
  TeamMember,
} from '../types/project';
import {
  downloadSharedFolderBundle,
  downloadSharedProjectBundle,
  findAutoShareFolder,
  formatAccessSummaryText,
  getEffectiveFolderSharing,
  getEffectiveProjectSharing,
} from '../utils/sharing';
import { SharingEditor, type SharingChoice } from './SharingEditor';

export type ShareModalTarget =
  | { kind: 'project'; project: Project }
  | { kind: 'folder'; folder: ProjectFolder };

interface ShareModalProps {
  target: ShareModalTarget;
  folders: ProjectFolder[];
  projects: Project[];
  teamMembers: TeamMember[];
  cloudEnabled?: boolean;
  cloudUserEmail?: string | null;
  onOpenLiveUpdates?: () => void;
  onClose: () => void;
  onSaveProjectSharing: (projectId: string, sharing: ProjectSharingSettings) => void;
  onSaveFolderSharing: (folderId: string, sharing: FolderSharingSettings) => void;
  onAddTeamMember: (name: string, email: string, defaultRole: ShareRole) => TeamMember;
  onDeleteTeamMember: (memberId: string) => void;
}

export function ShareModal({
  target,
  folders,
  projects,
  teamMembers,
  cloudEnabled = false,
  cloudUserEmail = null,
  onOpenLiveUpdates,
  onClose,
  onSaveProjectSharing,
  onSaveFolderSharing,
  onAddTeamMember,
  onDeleteTeamMember,
}: ShareModalProps) {
  const parentAutoShareFolder = useMemo(() => {
    if (target.kind === 'project') {
      return findAutoShareFolder(folders, target.project.folderId);
    }
    return null;
  }, [target, folders]);

  const initialChoice: SharingChoice = useMemo(() => {
    if (target.kind === 'project') {
      if (target.project.sharing) return target.project.sharing.mode;
      return parentAutoShareFolder ? 'inherit' : null;
    }
    if (target.folder.sharing) return target.folder.sharing.mode;
    return null;
  }, [target, parentAutoShareFolder]);

  const [choice, setChoice] = useState<SharingChoice>(initialChoice);
  const [members, setMembers] = useState<ShareMember[]>(() => {
    if (target.kind === 'project') return target.project.sharing?.members ?? [];
    return target.folder.sharing?.members ?? [];
  });
  const [autoShareChildren, setAutoShareChildren] = useState<boolean>(() =>
    target.kind === 'folder' ? Boolean(target.folder.sharing?.autoShareChildren) : false,
  );
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const previewEffective = useMemo(() => {
    if (target.kind === 'project') {
      const mock: Project = {
        ...target.project,
        sharing:
          choice === null
            ? undefined
            : {
                mode: choice,
                members: choice === 'team' ? members : [],
              },
      };
      return getEffectiveProjectSharing(mock, folders);
    }
    const mockFolder: ProjectFolder = {
      ...target.folder,
      sharing:
        choice === null
          ? undefined
          : {
              mode: choice === 'team' ? 'team' : 'private',
              autoShareChildren: choice === 'team' ? autoShareChildren : false,
              members: choice === 'team' ? members : [],
            },
    };
    return getEffectiveFolderSharing(mockFolder, folders);
  }, [target, choice, members, autoShareChildren, folders]);

  const title = target.kind === 'project' ? target.project.title : target.folder.name;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!choice) {
      setError('Please select a sharing preference before saving.');
      return;
    }
    if (choice === 'team' && members.length === 0) {
      setError('Add or select at least one teammate, or choose Only Me (Private).');
      return;
    }

    if (target.kind === 'project') {
      onSaveProjectSharing(target.project.id, {
        mode: choice,
        members: choice === 'team' ? members : [],
      });
    } else {
      onSaveFolderSharing(target.folder.id, {
        mode: choice === 'team' ? 'team' : 'private',
        autoShareChildren: choice === 'team' ? autoShareChildren : false,
        members: choice === 'team' ? members : [],
      });
    }
    onClose();
  };

  const handleCopySummary = async () => {
    const text = formatAccessSummaryText(
      title,
      target.kind === 'project' ? 'Project' : 'Folder',
      previewEffective,
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleDownloadBundle = () => {
    if (target.kind === 'project') {
      const updatedProject: Project =
        choice === null
          ? target.project
          : {
              ...target.project,
              sharing: { mode: choice, members: choice === 'team' ? members : [] },
            };
      downloadSharedProjectBundle(updatedProject, folders);
    } else {
      const updatedFolder: ProjectFolder =
        choice === null
          ? target.folder
          : {
              ...target.folder,
              sharing: {
                mode: choice === 'team' ? 'team' : 'private',
                autoShareChildren: choice === 'team' ? autoShareChildren : false,
                members: choice === 'team' ? members : [],
              },
            };
      downloadSharedFolderBundle(updatedFolder, folders, projects);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h2
                id="share-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                Share {target.kind === 'project' ? 'Project' : 'Folder'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sharing dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Status callout when overriding or inheriting */}
          {target.kind === 'project' && parentAutoShareFolder && choice !== 'inherit' && choice !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <FolderSync className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Custom setting — overriding auto-share from <strong>{parentAutoShareFolder.name}</strong>.
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setChoice('inherit');
                  setError('');
                }}
                className="inline-flex items-center gap-1 font-semibold underline cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Use folder default</span>
              </button>
            </div>
          )}

          <SharingEditor
            kind={target.kind}
            choice={choice}
            members={members}
            autoShareChildren={autoShareChildren}
            parentAutoShareFolder={parentAutoShareFolder}
            teamMembers={teamMembers}
            error={error}
            onChangeChoice={(next) => {
              setChoice(next);
              if (error) setError('');
            }}
            onChangeMembers={(next) => {
              setMembers(next);
              if (error) setError('');
            }}
            onChangeAutoShareChildren={setAutoShareChildren}
            onAddTeamMember={onAddTeamMember}
            onDeleteTeamMember={onDeleteTeamMember}
          />

          {/* Live Sync / Offline Share Package Tools */}
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-start gap-2 flex-1 min-w-[200px]">
                {cloudEnabled && cloudUserEmail ? (
                  <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                )}
                <span>
                  {cloudEnabled && cloudUserEmail ? (
                    <>
                      Live Updates are <strong>on</strong> ({cloudUserEmail}). Teammates with matching verified Google emails get enforced viewer/editor access automatically.
                    </>
                  ) : (
                    <>
                      Live Updates are currently <strong>off</strong> (local-only). Settings stay in this browser unless you turn on Firebase or send a share package below.
                    </>
                  )}
                </span>
              </span>
              {onOpenLiveUpdates && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLiveUpdates();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border border-emerald-300/80 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer shrink-0"
                >
                  <Cloud className="w-3 h-3" />
                  <span>{cloudEnabled && cloudUserEmail ? 'Manage Live Updates' : 'Turn on Live Updates'}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadBundle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Share Package (.json)</span>
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied Summary' : 'Copy Access Summary'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
            >
              Save Sharing Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
