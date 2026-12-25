import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  ListChecks,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CoachStep, CoachStepInput, CoachStepInputType } from '../types/project';
import {
  compressImageFileToDataUrl,
  createEmptyStepInput,
  inferInputExample,
  isStepInputFilled,
} from '../utils/coachInputs';
import { sanitizeExternalUrl } from '../utils/dateAndExport';

interface StepDeliverablesPanelProps {
  inputs: CoachStepInput[];
  onChange: (nextInputs: CoachStepInput[]) => void;
  step?: CoachStep;
  goal?: string;
  linkedProject?: boolean;
}

const INPUT_TYPE_OPTIONS: Array<{
  type: CoachStepInputType;
  label: string;
  description: string;
}> = [
  { type: 'text', label: 'Text Section', description: 'Statement, draft, outline, or summary' },
  { type: 'table', label: 'Table', description: 'Editable rows & columns' },
  { type: 'image', label: 'Image Upload', description: 'Mockup, moodboard, sketch, or photo' },
  { type: 'link', label: 'Link', description: 'URL to doc, deck, repo, or design' },
  { type: 'checklist', label: 'List', description: 'Custom deliverable items' },
];

function TypeIcon({ type, className = 'w-3.5 h-3.5' }: { type: CoachStepInputType; className?: string }) {
  switch (type) {
    case 'table':
      return <Table2 className={className} />;
    case 'image':
      return <ImageIcon className={className} />;
    case 'link':
      return <Link2 className={className} />;
    case 'checklist':
      return <ListChecks className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export function StepDeliverablesPanel({
  inputs,
  onChange,
  step,
  goal = '',
  linkedProject = false,
}: StepDeliverablesPanelProps) {
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [openExampleIds, setOpenExampleIds] = useState<Record<string, boolean>>({});
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const toggleExample = (id: string) => {
    setOpenExampleIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleUseStarter = (inp: CoachStepInput, exampleText: string) => {
    if (inp.type === 'text') {
      updateInput(inp.id, (curr) => ({ ...curr, textValue: exampleText }));
    } else if (inp.type === 'table' && inp.tableValue) {
      const cells = exampleText.split('|').map((c) => c.trim());
      const newRow = inp.tableValue.columns.map((_, idx) => cells[idx] ?? '');
      updateInput(inp.id, (curr) => {
        if (!curr.tableValue) return curr;
        const firstEmptyIdx = curr.tableValue.rows.findIndex((r) =>
          r.every((c) => c.trim() === ''),
        );
        const rows =
          firstEmptyIdx !== -1
            ? curr.tableValue.rows.map((r, i) => (i === firstEmptyIdx ? newRow : r))
            : [...curr.tableValue.rows, newRow];
        return { ...curr, tableValue: { ...curr.tableValue, rows } };
      });
    } else if (inp.type === 'checklist') {
      const lines = exampleText
        .split('\n')
        .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
        .filter((l) => l && !/^example items:?$/i.test(l));
      if (lines.length === 0) return;
      updateInput(inp.id, (curr) => ({
        ...curr,
        checklistValue: [
          ...(curr.checklistValue ?? []).filter((it) => it.text.trim() !== ''),
          ...lines.map((text, idx) => ({
            id: `cli-ex-${Date.now()}-${idx}`,
            text,
            done: false,
          })),
        ],
      }));
    }
    setOpenExampleIds((prev) => ({ ...prev, [inp.id]: false }));
  };

  const filledCount = inputs.filter(isStepInputFilled).length;

  const updateInput = (id: string, patch: (curr: CoachStepInput) => CoachStepInput) => {
    onChange(inputs.map((inp) => (inp.id === id ? patch(inp) : inp)));
  };

  const handleAddInput = (type: CoachStepInputType) => {
    const labelMap: Record<CoachStepInputType, string> = {
      text: 'Written Section',
      table: 'Working Table',
      image: 'Image Upload',
      link: 'Deliverable Link',
      checklist: 'Deliverable List',
    };
    const next = createEmptyStepInput(type, labelMap[type]);
    onChange([...inputs, next]);
    setShowAddMenu(false);
  };

  const handleRemoveInput = (id: string) => {
    onChange(inputs.filter((inp) => inp.id !== id));
  };

  const handleImageSelect = async (id: string, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose an image file (PNG, JPG, WebP, or GIF).');
      return;
    }
    setUploadError(null);
    setUploadingId(id);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      updateInput(id, (curr) => ({
        ...curr,
        imageValue: {
          dataUrl,
          fileName: file.name,
          caption: curr.imageValue?.caption ?? '',
        },
      }));
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load image.');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-3 pt-1">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Your Inputs for This Step
          </h4>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
            {filledCount}/{inputs.length} filled
          </span>
          {linkedProject && (
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
              • Syncs to project
            </span>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAddMenu((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add Input</span>
          </button>

          {showAddMenu && (
            <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-20 p-1.5 space-y-0.5">
              {INPUT_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => handleAddInput(opt.type)}
                  className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <TypeIcon type={opt.type} className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {opt.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {uploadError && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss image error"
            className="cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Input Cards */}
      <div className="space-y-3">
        {inputs.map((inp) => {
          const filled = isStepInputFilled(inp);
          const safeLink = inp.linkUrl ? sanitizeExternalUrl(inp.linkUrl) : '';
          const exampleText = step ? inferInputExample(inp, step, goal) : inp.example?.trim() || '';
          const showExample = Boolean(openExampleIds[inp.id]);
          const canApplyStarter =
            inp.type === 'text' || inp.type === 'table' || inp.type === 'checklist';

          return (
            <div
              key={inp.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 space-y-2.5"
            >
              {/* Card Header: editable title + example toggle + remove */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className={`shrink-0 ${
                      filled
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    <TypeIcon type={inp.type} className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    value={inp.label}
                    onChange={(e) =>
                      updateInput(inp.id, (curr) => ({ ...curr, label: e.target.value }))
                    }
                    aria-label="Input section label"
                    className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:underline decoration-slate-300 dark:decoration-slate-600"
                  />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {exampleText && (
                    <button
                      type="button"
                      onClick={() => toggleExample(inp.id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        showExample
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                          : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                      }`}
                    >
                      <Lightbulb className="w-3 h-3" />
                      <span>{showExample ? 'Hide example' : 'Show example'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveInput(inp.id)}
                    title="Remove input section"
                    aria-label={`Remove ${inp.label}`}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {inp.prompt && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {inp.prompt}
                </p>
              )}

              {showExample && exampleText && (
                <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="w-3 h-3" />
                      <span>Sample Example</span>
                    </span>
                    {canApplyStarter && (
                      <button
                        type="button"
                        onClick={() => handleUseStarter(inp, exampleText)}
                        className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                      >
                        {inp.type === 'table' ? 'Add sample row' : 'Use as starter'}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {exampleText}
                  </p>
                </div>
              )}

              {/* TEXT */}
              {inp.type === 'text' && (
                <textarea
                  rows={3}
                  value={inp.textValue ?? ''}
                  onChange={(e) =>
                    updateInput(inp.id, (curr) => ({ ...curr, textValue: e.target.value }))
                  }
                  placeholder={`Write your ${inp.label.toLowerCase()} here...`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/15 resize-y"
                />
              )}

              {/* TABLE */}
              {inp.type === 'table' && inp.tableValue && (
                <div className="space-y-2">
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                          {inp.tableValue.columns.map((col, colIdx) => (
                            <th
                              key={`${inp.id}-col-${colIdx}`}
                              className="p-1.5 text-left font-semibold text-slate-700 dark:text-slate-200 min-w-[120px]"
                            >
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={col}
                                  onChange={(e) =>
                                    updateInput(inp.id, (curr) => {
                                      if (!curr.tableValue) return curr;
                                      const columns = curr.tableValue.columns.map((c, i) =>
                                        i === colIdx ? e.target.value : c,
                                      );
                                      return { ...curr, tableValue: { ...curr.tableValue, columns } };
                                    })
                                  }
                                  aria-label={`Column ${colIdx + 1} header`}
                                  className="w-full bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
                                />
                                {inp.tableValue!.columns.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateInput(inp.id, (curr) => {
                                        if (!curr.tableValue) return curr;
                                        return {
                                          ...curr,
                                          tableValue: {
                                            columns: curr.tableValue.columns.filter(
                                              (_, i) => i !== colIdx,
                                            ),
                                            rows: curr.tableValue.rows.map((r) =>
                                              r.filter((_, i) => i !== colIdx),
                                            ),
                                          },
                                        };
                                      })
                                    }
                                    aria-label={`Remove column ${col}`}
                                    className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </th>
                          ))}
                          <th className="w-8 p-1" />
                        </tr>
                      </thead>
                      <tbody>
                        {inp.tableValue.rows.map((row, rowIdx) => (
                          <tr
                            key={`${inp.id}-row-${rowIdx}`}
                            className="border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                          >
                            {inp.tableValue!.columns.map((_, colIdx) => (
                              <td
                                key={`${inp.id}-cell-${rowIdx}-${colIdx}`}
                                className="p-1"
                              >
                                <input
                                  type="text"
                                  value={row[colIdx] ?? ''}
                                  onChange={(e) =>
                                    updateInput(inp.id, (curr) => {
                                      if (!curr.tableValue) return curr;
                                      const rows = curr.tableValue.rows.map((r, ri) =>
                                        ri === rowIdx
                                          ? curr.tableValue!.columns.map((__, ci) =>
                                              ci === colIdx ? e.target.value : r[ci] ?? '',
                                            )
                                          : r,
                                      );
                                      return { ...curr, tableValue: { ...curr.tableValue, rows } };
                                    })
                                  }
                                  placeholder="—"
                                  className="w-full rounded px-2 py-1 text-xs text-slate-800 dark:text-slate-100 bg-transparent focus:bg-slate-50 dark:focus:bg-slate-800 focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                                />
                              </td>
                            ))}
                            <td className="p-1 text-center">
                              {inp.tableValue!.rows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateInput(inp.id, (curr) => {
                                      if (!curr.tableValue) return curr;
                                      return {
                                        ...curr,
                                        tableValue: {
                                          ...curr.tableValue,
                                          rows: curr.tableValue.rows.filter((_, ri) => ri !== rowIdx),
                                        },
                                      };
                                    })
                                  }
                                  aria-label={`Remove row ${rowIdx + 1}`}
                                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateInput(inp.id, (curr) => {
                          if (!curr.tableValue) return curr;
                          return {
                            ...curr,
                            tableValue: {
                              ...curr.tableValue,
                              rows: [
                                ...curr.tableValue.rows,
                                curr.tableValue.columns.map(() => ''),
                              ],
                            },
                          };
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Row</span>
                    </button>
                    {inp.tableValue.columns.length < 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateInput(inp.id, (curr) => {
                            if (!curr.tableValue) return curr;
                            const nextCol = `Column ${curr.tableValue.columns.length + 1}`;
                            return {
                              ...curr,
                              tableValue: {
                                columns: [...curr.tableValue.columns, nextCol],
                                rows: curr.tableValue.rows.map((r) => [...r, '']),
                              },
                            };
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Column</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* IMAGE */}
              {inp.type === 'image' && (
                <div className="space-y-2">
                  <input
                    ref={(el) => {
                      fileRefs.current[inp.id] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      void handleImageSelect(inp.id, file);
                      e.target.value = '';
                    }}
                  />

                  {inp.imageValue?.dataUrl ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                      <div className="relative overflow-hidden rounded-md bg-slate-100 dark:bg-slate-950">
                        <img
                          src={inp.imageValue.dataUrl}
                          alt={inp.imageValue.caption || inp.label}
                          className="max-h-64 w-full object-contain mx-auto"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={inp.imageValue.caption ?? ''}
                          onChange={(e) =>
                            updateInput(inp.id, (curr) => ({
                              ...curr,
                              imageValue: {
                                dataUrl: curr.imageValue?.dataUrl || '',
                                fileName: curr.imageValue?.fileName,
                                caption: e.target.value,
                              },
                            }))
                          }
                          placeholder="Add an optional caption or note..."
                          className="flex-1 min-w-[160px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => fileRefs.current[inp.id]?.click()}
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateInput(inp.id, (curr) => ({
                                ...curr,
                                imageValue: { dataUrl: '', caption: '' },
                              }))
                            }
                            className="px-2.5 py-1.5 rounded border border-rose-200 dark:border-rose-900/60 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingId === inp.id}
                      onClick={() => fileRefs.current[inp.id]?.click()}
                      className="w-full flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-500 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Upload className="w-4 h-4" />
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {uploadingId === inp.id ? 'Processing image...' : 'Click to upload an image'}
                      </span>
                      <span className="text-[11px]">PNG, JPG, or WebP · automatically compressed</span>
                    </button>
                  )}
                </div>
              )}

              {/* LINK */}
              {inp.type === 'link' && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={inp.linkLabel ?? ''}
                    onChange={(e) =>
                      updateInput(inp.id, (curr) => ({ ...curr, linkLabel: e.target.value }))
                    }
                    placeholder="Title (optional)"
                    className="sm:w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                  />
                  <input
                    type="url"
                    value={inp.linkUrl ?? ''}
                    onChange={(e) =>
                      updateInput(inp.id, (curr) => ({ ...curr, linkUrl: e.target.value }))
                    }
                    placeholder="https://..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                  />
                  {safeLink && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </a>
                  )}
                </div>
              )}

              {/* CHECKLIST / DELIVERABLE LIST */}
              {inp.type === 'checklist' && (
                <div className="space-y-1.5">
                  {(inp.checklistValue ?? []).map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateInput(inp.id, (curr) => ({
                            ...curr,
                            checklistValue: (curr.checklistValue ?? []).map((it) =>
                              it.id === item.id ? { ...it, done: !it.done } : it,
                            ),
                          }))
                        }
                        aria-label={item.done ? 'Mark item incomplete' : 'Mark item complete'}
                        className="shrink-0 text-slate-400 hover:text-emerald-600 cursor-pointer"
                      >
                        {item.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) =>
                          updateInput(inp.id, (curr) => ({
                            ...curr,
                            checklistValue: (curr.checklistValue ?? []).map((it) =>
                              it.id === item.id ? { ...it, text: e.target.value } : it,
                            ),
                          }))
                        }
                        placeholder="Add item..."
                        className={`flex-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs focus:outline-none ${
                          item.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateInput(inp.id, (curr) => ({
                            ...curr,
                            checklistValue: (curr.checklistValue ?? []).filter(
                              (it) => it.id !== item.id,
                            ),
                          }))
                        }
                        aria-label="Remove list item"
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateInput(inp.id, (curr) => ({
                        ...curr,
                        checklistValue: [
                          ...(curr.checklistValue ?? []),
                          {
                            id: `cli-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            text: '',
                            done: false,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Item</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {inputs.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
            No input sections on this step yet. Click <strong>Add Input</strong> above to attach a text box, table, image upload, link, or list.
          </div>
        )}
      </div>
    </div>
  );
}
