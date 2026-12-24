import { useState, type FormEvent } from 'react';
import {
  Check,
  FolderSync,
  Lock,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  ProjectFolder,
  ShareMember,
  ShareRole,
  TeamMember,
} from '../types/project';

export type SharingChoice = 'private' | 'team' | 'inherit' | null;

interface SharingEditorProps {
  kind: 'project' | 'folder';
  choice: SharingChoice;
  members: ShareMember[];
  autoShareChildren?: boolean;
  parentAutoShareFolder?: ProjectFolder | null;
  teamMembers: TeamMember[];
  error?: string;
  onChangeChoice: (next: Exclude<SharingChoice, null>) => void;
  onChangeMembers: (next: ShareMember[]) => void;
  onChangeAutoShareChildren?: (next: boolean) => void;
  onAddTeamMember: (name: string, email: string, defaultRole: ShareRole) => TeamMember;
  onDeleteTeamMember: (memberId: string) => void;
}

export function SharingEditor({
  kind,
  choice,
  members,
  autoShareChildren = false,
  parentAutoShareFolder = null,
  teamMembers,
  error,
  onChangeChoice,
  onChangeMembers,
  onChangeAutoShareChildren,
  onAddTeamMember,
  onDeleteTeamMember,
}: SharingEditorProps) {
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<ShareRole>('editor');
  const [addError, setAddError] = useState('');

  const canInherit = kind === 'project' && Boolean(parentAutoShareFolder?.sharing?.members.length || parentAutoShareFolder?.sharing?.mode === 'team');

  const isSelected = (memberId: string) => members.some((m) => m.id === memberId);

  const toggleMember = (tm: TeamMember) => {
    if (isSelected(tm.id)) {
      onChangeMembers(members.filter((m) => m.id !== tm.id));
    } else {
      onChangeMembers([
        ...members,
        { id: tm.id, name: tm.name, email: tm.email, role: tm.defaultRole },
      ]);
    }
  };

  const changeMemberRole = (memberId: string, role: ShareRole) => {
    onChangeMembers(members.map((m) => (m.id === memberId ? { ...m, role } : m)));
  };

  const handleQuickAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setAddError('Enter a teammate name.');
      return;
    }
    const created = onAddTeamMember(trimmedName, newEmail.trim(), newRole);
    onChangeMembers([
      ...members,
      { id: created.id, name: created.name, email: created.email, role: created.defaultRole },
    ]);
    setNewName('');
    setNewEmail('');
    setNewRole('editor');
    setAddError('');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          Sharing Preference <span className="text-rose-500">*</span>
        </label>
        {choice === null && (
          <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
            Required — please choose
          </span>
        )}
      </div>

      {/* Mode Selection Cards */}
      <div
        className={`grid grid-cols-1 gap-2 ${
          canInherit ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        {canInherit && parentAutoShareFolder && (
          <button
            type="button"
            onClick={() => onChangeChoice('inherit')}
            className={`flex flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
              choice === 'inherit'
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 ring-1 ring-indigo-500/30'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <FolderSync className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>Match Folder</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              Auto-share with {parentAutoShareFolder.name}’s team (
              {parentAutoShareFolder.sharing?.members.length ?? 0})
            </p>
          </button>
        )}

        <button
          type="button"
          onClick={() => onChangeChoice('private')}
          className={`flex flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
            choice === 'private'
              ? 'border-slate-900 dark:border-slate-100 bg-slate-100/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 ring-1 ring-slate-900/20 dark:ring-slate-100/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Only Me (Private)</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {canInherit
              ? 'Override folder and keep this item private'
              : `Keep this ${kind} private`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeChoice('team')}
          className={`flex flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
            choice === 'team'
              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/30'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{canInherit ? 'Custom Team' : 'Share with Team'}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {canInherit
              ? 'Override folder with specific people'
              : 'Pick specific teammates and roles'}
          </p>
        </button>
      </div>

      {/* Preview of inherited folder members */}
      {choice === 'inherit' && parentAutoShareFolder?.sharing && (
        <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-1.5">
          <p className="text-[11px] font-medium text-indigo-800 dark:text-indigo-300">
            Automatically shared with {parentAutoShareFolder.name}’s team:
          </p>
          {parentAutoShareFolder.sharing.members.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No teammates added to that folder yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {parentAutoShareFolder.sharing.members.map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-slate-700 dark:text-slate-200"
                >
                  <span>{m.name}</span>
                  <span className="text-[10px] text-slate-400">
                    {m.role === 'editor' ? 'Editor' : 'Viewer'}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Team Member Picker & Folder Auto-Share Toggle */}
      {choice === 'team' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-3">
          {kind === 'folder' && onChangeAutoShareChildren && (
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Auto-share everything inside this folder
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Projects in this folder can automatically share with these same people, and individual items can still customize their own settings.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoShareChildren}
                aria-label="Auto-share everything inside this folder"
                onClick={() => onChangeAutoShareChildren(!autoShareChildren)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-0.5 ${
                  autoShareChildren
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    autoShareChildren ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}

          {/* Existing Team Roster */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Select Teammates ({members.length} selected)
            </p>
            {teamMembers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No teammates saved yet — add someone below.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {teamMembers.map((tm) => {
                  const selected = isSelected(tm.id);
                  const assignedRole =
                    members.find((m) => m.id === tm.id)?.role ?? tm.defaultRole;
                  return (
                    <div
                      key={tm.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                        selected
                          ? 'border-emerald-300 dark:border-emerald-800/80 bg-white dark:bg-slate-900'
                          : 'border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMember(tm)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {tm.name}
                          </p>
                          {tm.email && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {tm.email}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {selected && (
                          <select
                            aria-label={`Role for ${tm.name}`}
                            value={assignedRole}
                            onChange={(e) =>
                              changeMemberRole(tm.id, e.target.value as ShareRole)
                            }
                            className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onChangeMembers(members.filter((m) => m.id !== tm.id));
                            onDeleteTeamMember(tm.id);
                          }}
                          title={`Remove ${tm.name} from saved team`}
                          aria-label={`Remove ${tm.name} from saved team`}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Teammate Inline Form (uses div/button so it doesn't nest <form> inside parent modals!) */}
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 inline-flex items-center gap-1">
              <UserPlus className="w-3 h-3" />
              <span>Add Teammate</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (addError) setAddError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickAdd(e as unknown as FormEvent);
                  }
                }}
                placeholder="Name"
                className="sm:col-span-4 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickAdd(e as unknown as FormEvent);
                  }
                }}
                placeholder="Email (optional)"
                className="sm:col-span-4 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as ShareRole)}
                className="sm:col-span-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                type="button"
                onClick={handleQuickAdd}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 text-white px-2 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {addError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{addError}</p>}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
