import { useState, type FormEvent } from 'react';
import { Folder, X } from 'lucide-react';
import { FOLDER_COLORS, FOLDER_COLOR_META } from '../constants/categories';
import type { FolderColor, ProjectFolder } from '../types/project';

interface FolderModalProps {
  initialFolder?: ProjectFolder | null;
  onClose: () => void;
  onSave: (name: string, color: FolderColor, existingId?: string) => void;
}

export function FolderModal({ initialFolder, onClose, onSave }: FolderModalProps) {
  const [name, setName] = useState(initialFolder?.name ?? '');
  const [color, setColor] = useState<FolderColor>(initialFolder?.color ?? 'blue');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a folder name.');
      return;
    }
    onSave(trimmed, color, initialFolder?.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Folder className={`w-4 h-4 ${FOLDER_COLOR_META[color].iconText}`} />
            <h2
              id="folder-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {initialFolder ? 'Rename Folder' : 'New Folder'}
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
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
