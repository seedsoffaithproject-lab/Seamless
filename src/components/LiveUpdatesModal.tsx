import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';

export type CloudSyncStatus = 'off' | 'connecting' | 'signed_out' | 'syncing' | 'live' | 'error';

export interface CloudSyncState {
  enabled: boolean;
  user: User | null;
  status: CloudSyncStatus;
  error: string | null;
  lastSyncedAt: string | null;
  ownedProjectCount: number;
  sharedProjectCount: number;
  ownedFolderCount: number;
  sharedFolderCount: number;
}

interface LiveUpdatesModalProps {
  cloudState: CloudSyncState;
  localProjectCount: number;
  localFolderCount: number;
  isUploading: boolean;
  uploadMessage: string | null;
  onClose: () => void;
  onToggleEnabled: (nextEnabled: boolean) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUploadLocalItems: () => void;
}

export function LiveUpdatesModal({
  cloudState,
  localProjectCount,
  localFolderCount,
  isUploading,
  uploadMessage,
  onClose,
  onToggleEnabled,
  onSignIn,
  onSignOut,
  onUploadLocalItems,
}: LiveUpdatesModalProps) {
  const { enabled, user, status, error } = cloudState;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-updates-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            {enabled ? (
              <Cloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <CloudOff className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2
                id="live-updates-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Live Updates & Cloud Sharing
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional Firebase sync — off by default until you turn it on
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Updates settings"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Opt-in Master Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Turn on Live Updates (Firebase)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {enabled
                  ? 'Live cloud sync and enforced viewer/editor sharing are enabled.'
                  : 'Currently in local-only mode. Nothing is sent to the cloud.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="Toggle Firebase Live Updates"
              onClick={() => onToggleEnabled(!enabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Side-by-side plain comparison */}
          {!enabled && (
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                  <span>Local-Only (Active)</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Everything stays inside this browser. Share snapshots anytime by downloading a package file.
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Users className="w-3.5 h-3.5" />
                  <span>Live Updates (Optional)</span>
                </div>
                <p className="text-emerald-700/90 dark:text-emerald-400 leading-relaxed">
                  Sign in with Google to sync across devices, see teammate edits live, and enforce viewer/editor access.
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Enabled: Signed out */}
          {enabled && !user && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Sign in with Google to connect your workspace
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your verified Google email lets teammates share folders and projects with you securely.
              </p>
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={onSignIn}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-60 cursor-pointer"
              >
                {status === 'connecting' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>{status === 'connecting' ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          )}

          {/* Enabled: Signed in */}
          {enabled && user && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-sm font-semibold shrink-0">
                      {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {user.displayName || 'Google Account'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              {/* Live status & counts */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    {status === 'syncing' ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    <span>Status</span>
                  </div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {status === 'syncing' ? 'Syncing...' : status === 'error' ? 'Needs attention' : 'Live sync active'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                  <div className="text-slate-500 dark:text-slate-400">Synced Items</div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                    {cloudState.ownedProjectCount + cloudState.sharedProjectCount} projects ·{' '}
                    {cloudState.ownedFolderCount + cloudState.sharedFolderCount} folders
                  </p>
                  {cloudState.sharedProjectCount + cloudState.sharedFolderCount > 0 && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                      {cloudState.sharedProjectCount} shared project{cloudState.sharedProjectCount === 1 ? '' : 's'} ·{' '}
                      {cloudState.sharedFolderCount} shared folder{cloudState.sharedFolderCount === 1 ? '' : 's'}
                    </p>
                  )}
                </div>
              </div>

              {/* Manual push of existing local data */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2.5">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Push your current {localProjectCount} project{localProjectCount === 1 ? '' : 's'} &{' '}
                  {localFolderCount} folder{localFolderCount === 1 ? '' : 's'} to the cloud.
                </div>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={onUploadLocalItems}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" />
                  )}
                  <span>{isUploading ? 'Uploading...' : 'Upload Local Items'}</span>
                </button>
              </div>

              {uploadMessage && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {uploadMessage}
                </p>
              )}
            </div>
          )}

          {/* Honest footnote */}
          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
            <span>
              Turning Live Updates off keeps all your local projects safe in this browser. Uploaded file attachments remain stored locally on each device.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
