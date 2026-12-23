import { useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Trash2,
} from 'lucide-react';
import { sanitizeExternalUrl } from '../utils/dateAndExport';
import type { ProjectLink, ProjectLinkTag } from '../types/project';

interface ProjectNotesLinksPanelProps {
  notesContent: string;
  links: ProjectLink[];
  onChangeNotes: (next: string) => void;
  onChangeLinks: (next: ProjectLink[]) => void;
}

const LINK_TAGS: ProjectLinkTag[] = ['Doc', 'Design', 'Vendor', 'Reference', 'Repo', 'Other'];

const TAG_STYLE: Record<ProjectLinkTag, string> = {
  Doc: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  Design: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
  Vendor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/70',
  Reference: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  Repo: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  Other: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export function ProjectNotesLinksPanel({
  notesContent,
  links,
  onChangeNotes,
  onChangeLinks,
}: ProjectNotesLinksPanelProps) {
  const [isExpanded, setIsExpanded] = useState(
    () => Boolean(notesContent.trim()) || links.length > 0,
  );
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [tag, setTag] = useState<ProjectLinkTag>('Doc');
  const [linkError, setLinkError] = useState('');

  const handleAddLink = (e: FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeExternalUrl(url);
    if (!safeUrl) {
      setLinkError('Enter a valid http:// or https:// URL.');
      return;
    }
    const cleanLabel = label.trim() || new URL(safeUrl).hostname.replace(/^www\./, '');
    const created: ProjectLink = {
      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      url: safeUrl,
      tag,
    };
    onChangeLinks([...links, created]);
    setLabel('');
    setUrl('');
    setLinkError('');
  };

  const handleDeleteLink = (id: string) => {
    onChangeLinks(links.filter((l) => l.id !== id));
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors rounded-xl cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <FileText className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Notes &amp; Reference Links
            </h2>
            {!isExpanded && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                {notesContent.trim() ? 'Scratchpad saved' : 'No notes yet'} · {links.length}{' '}
                {links.length === 1 ? 'link' : 'links'}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
          <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {isExpanded && (
        <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Freeform Project Scratchpad */}
          <div className="space-y-2">
            <label
              htmlFor="project-scratchpad-notes"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Workspace Scratchpad</span>
            </label>
            <textarea
              id="project-scratchpad-notes"
              rows={6}
              value={notesContent}
              onChange={(e) => onChangeNotes(e.target.value)}
              placeholder="Meeting notes, vendor instructions, decisions, copy drafts, or reminders..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/15 focus:bg-white dark:focus:bg-slate-900 transition-colors leading-relaxed"
            />
          </div>

          {/* Saved Reference Links */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Saved Links ({links.length})</span>
              </span>
            </div>

            <form onSubmit={handleAddLink} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (e.g. Figma deck)"
                aria-label="Link label"
                className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <input
                type="text"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (linkError) setLinkError('');
                }}
                placeholder="https://..."
                aria-label="Link URL"
                className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <select
                value={tag}
                onChange={(e) => setTag(e.target.value as ProjectLinkTag)}
                aria-label="Link category"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                {LINK_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                aria-label="Add reference link"
                className="sm:col-span-1 inline-flex items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 px-2 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            {linkError && <p className="text-xs text-rose-600 dark:text-rose-400">{linkError}</p>}

            {links.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                Save Google Docs, Figma boards, vendor contracts, or repos here.
              </div>
            ) : (
              <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {links.map((link) => {
                  const safeHref = sanitizeExternalUrl(link.url);
                  return (
                    <li
                      key={link.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3 py-2"
                    >
                      <div className="min-w-0 flex items-center gap-2 flex-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border shrink-0 ${TAG_STYLE[link.tag]}`}
                        >
                          {link.tag}
                        </span>
                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                          >
                            <span className="truncate">{link.label}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-500 truncate">{link.label}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteLink(link.id)}
                        aria-label={`Delete link ${link.label}`}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
