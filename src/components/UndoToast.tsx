import { RotateCcw, X } from 'lucide-react';

interface UndoToastProps {
  message: string;
  onUndo?: () => void;
  onDismiss: () => void;
}

export function UndoToast({ message, onUndo, onDismiss }: UndoToastProps) {
  return (
    <div
      role="status"
      className="print-hide fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-slate-700 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 text-white px-4 py-3 shadow-xl text-xs max-w-sm"
    >
      <span className="flex-1 leading-snug">{message}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white font-semibold transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Undo</span>
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-0.5 text-slate-400 hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
