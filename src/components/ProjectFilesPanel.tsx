import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ProjectFileMeta } from '../types/project';
import {
  deleteProjectFileBlob,
  downloadProjectFile,
  formatFileSize,
  getProjectFileBlob,
  saveProjectFile,
} from '../utils/fileStore';

interface ProjectFilesPanelProps {
  projectId: string;
  files: ProjectFileMeta[];
  onChangeFiles: (nextFiles: ProjectFileMeta[]) => void;
}

function getFileIcon(mimeType: string, name: string) {
  const lower = name.toLowerCase();
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType.includes('spreadsheet') || mimeType.includes('csv') || /\.(xlsx?|csv)$/.test(lower)) {
    return FileSpreadsheet;
  }
  if (mimeType.includes('zip') || /\.(zip|rar|7z|tar|gz)$/.test(lower)) return FileArchive;
  if (mimeType.includes('pdf') || mimeType.startsWith('text/') || /\.(pdf|docx?|txt|md)$/.test(lower)) {
    return FileText;
  }
  return File;
}

function canPreviewInline(meta: ProjectFileMeta): boolean {
  return meta.mimeType.startsWith('image/') || meta.mimeType === 'application/pdf';
}

export function ProjectFilesPanel({
  projectId,
  files,
  onChangeFiles,
}: ProjectFilesPanelProps) {
  const [isExpanded, setIsExpanded] = useState(files.length > 0);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ meta: ProjectFileMeta; url: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const totalSize = files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);

  const processFiles = async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (incoming.length === 0) return;

    setIsUploading(true);
    setNotice(null);
    const savedMetas: ProjectFileMeta[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      try {
        const meta = await saveProjectFile(projectId, file);
        savedMetas.push(meta);
      } catch (err: unknown) {
        errors.push(err instanceof Error ? err.message : `Failed to upload "${file.name}".`);
      }
    }

    if (savedMetas.length > 0) {
      onChangeFiles([...savedMetas, ...files]);
      setIsExpanded(true);
    }

    if (errors.length > 0) {
      setNotice({ type: 'error', message: errors[0] });
    } else if (savedMetas.length > 0) {
      setNotice({
        type: 'success',
        message: `Uploaded ${savedMetas.length} ${savedMetas.length === 1 ? 'file' : 'files'} locally.`,
      });
    }
    setIsUploading(false);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleDownload = async (meta: ProjectFileMeta) => {
    const ok = await downloadProjectFile(meta);
    if (!ok) {
      setNotice({
        type: 'error',
        message: `File data for "${meta.name}" is not stored in this browser (it may have been imported from metadata only).`,
      });
    }
  };

  const handlePreview = async (meta: ProjectFileMeta) => {
    const blob = await getProjectFileBlob(meta.id);
    if (!blob) {
      setNotice({
        type: 'error',
        message: `File data for "${meta.name}" is not available in this browser.`,
      });
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreview({ meta, url });
  };

  const closePreview = () => {
    if (preview) {
      URL.revokeObjectURL(preview.url);
    }
    setPreview(null);
  };

  const handleDelete = async (meta: ProjectFileMeta) => {
    await deleteProjectFileBlob(meta.id);
    onChangeFiles(files.filter((f) => f.id !== meta.id));
    setConfirmDeleteId(null);
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors rounded-xl cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="p-1.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400">
            <Paperclip className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Files & Attachments
              </h2>
              <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {files.length}
              </span>
            </div>
            {!isExpanded && files.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                {formatFileSize(totalSize)} stored in this browser
              </p>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
          <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3.5">
          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-lg border-2 border-dashed px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
              isDragging
                ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-950/40'
            }`}
          >
            <div className="text-xs text-slate-600 dark:text-slate-400">
              <p className="font-medium text-slate-800 dark:text-slate-200">
                Drag and drop files here, or choose files to upload
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-500">
                PDFs, images, spreadsheets, docs, or archives · Up to 25 MB each · Saved locally in this browser
              </p>
            </div>

            <div className="shrink-0">
              <input
                ref={inputRef}
                type="file"
                multiple
                onChange={handleFileInput}
                className="hidden"
                aria-label="Upload project files"
              />
              <button
                type="button"
                disabled={isUploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {isUploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{isUploading ? 'Uploading...' : 'Upload Files'}</span>
              </button>
            </div>
          </div>

          {notice && (
            <div
              role="status"
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                notice.type === 'error'
                  ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                  : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span>{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className="p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Uploaded Files List */}
          {files.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">
              No files attached yet. Upload reference PDFs, mockups, receipts, or documents.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {files.map((meta) => {
                const Icon = getFileIcon(meta.mimeType, meta.name);
                const isConfirming = confirmDeleteId === meta.id;
                return (
                  <div
                    key={meta.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-3.5 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <span className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {meta.name}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                        {formatFileSize(meta.size)} · {meta.uploadedAt.slice(0, 10)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {canPreviewInline(meta) && (
                        <button
                          type="button"
                          onClick={() => void handlePreview(meta)}
                          title="Preview file"
                          aria-label={`Preview ${meta.name}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleDownload(meta)}
                        title="Download file"
                        aria-label={`Download ${meta.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span className="hidden sm:inline">Download</span>
                      </button>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1 ml-1">
                          <button
                            type="button"
                            onClick={() => void handleDelete(meta)}
                            className="px-2 py-1 rounded text-[11px] bg-rose-600 text-white cursor-pointer"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 rounded text-[11px] text-slate-500 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(meta.id)}
                          title="Delete file"
                          aria-label={`Delete ${meta.name}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Inline Preview Modal for Images & PDFs */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${preview.meta.name}`}
          onClick={closePreview}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {preview.meta.name}
                </p>
                <p className="text-[11px] text-slate-400 font-mono">
                  {formatFileSize(preview.meta.size)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(preview.meta)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-4">
              {preview.meta.mimeType.startsWith('image/') ? (
                <img
                  src={preview.url}
                  alt={preview.meta.name}
                  className="max-w-full max-h-[72vh] rounded shadow object-contain"
                />
              ) : (
                <iframe
                  src={preview.url}
                  title={preview.meta.name}
                  className="w-full h-[72vh] rounded bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
