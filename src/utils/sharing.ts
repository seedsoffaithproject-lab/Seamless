import type {
  FolderSharingSettings,
  Project,
  ProjectFolder,
  ProjectSharingSettings,
  ShareMember,
  ShareRole,
  TeamMember,
} from '../types/project';
import { getFolderSubtreeIds } from './folderTree';

export interface EffectiveSharing {
  mode: 'private' | 'team';
  members: ShareMember[];
  isInherited: boolean;
  isCustomOverride: boolean;
  sourceFolder: ProjectFolder | null;
  needsSelection: boolean;
  autoShareChildren?: boolean;
}

export function normalizeShareMembers(raw: unknown): ShareMember[] {
  if (!Array.isArray(raw)) return [];
  const valid: ShareMember[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ShareMember>;
    if (typeof obj.id !== 'string' || typeof obj.name !== 'string') continue;
    if (seen.has(obj.id)) continue;
    seen.add(obj.id);
    const role: ShareRole = obj.role === 'editor' ? 'editor' : 'viewer';
    valid.push({
      id: obj.id,
      name: obj.name.trim() || 'Teammate',
      email: typeof obj.email === 'string' ? obj.email.trim() : '',
      role,
    });
  }
  return valid;
}

export function normalizeFolderSharing(raw: unknown): FolderSharingSettings | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<FolderSharingSettings>;
  const mode = obj.mode === 'team' ? 'team' : obj.mode === 'private' ? 'private' : null;
  if (!mode) return undefined;
  const members = mode === 'team' ? normalizeShareMembers(obj.members) : [];
  return {
    mode,
    autoShareChildren: mode === 'team' ? Boolean(obj.autoShareChildren) : false,
    members,
  };
}

export function normalizeProjectSharing(raw: unknown): ProjectSharingSettings | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<ProjectSharingSettings>;
  const mode =
    obj.mode === 'team'
      ? 'team'
      : obj.mode === 'inherit'
        ? 'inherit'
        : obj.mode === 'private'
          ? 'private'
          : null;
  if (!mode) return undefined;
  const members = mode === 'team' ? normalizeShareMembers(obj.members) : [];
  return { mode, members };
}

export function normalizeTeamMembers(raw: unknown): TeamMember[] {
  if (!Array.isArray(raw)) return [];
  const result: TeamMember[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<TeamMember>;
    if (typeof obj.id !== 'string' || typeof obj.name !== 'string') continue;
    if (seen.has(obj.id)) continue;
    seen.add(obj.id);
    result.push({
      id: obj.id,
      name: obj.name.trim() || 'Teammate',
      email: typeof obj.email === 'string' ? obj.email.trim() : '',
      defaultRole: obj.defaultRole === 'editor' ? 'editor' : 'viewer',
    });
  }
  return result;
}

/**
 * Walk from `folderId` upward through `parentId` to find the nearest folder
 * configured to automatically share its contents with a team.
 */
export function findAutoShareFolder(
  folders: ProjectFolder[],
  folderId: string | null | undefined,
): ProjectFolder | null {
  if (!folderId) return null;
  const map = new Map(folders.map((f) => [f.id, f]));
  const visited = new Set<string>();
  let curr = map.get(folderId);
  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    if (curr.sharing?.mode === 'team' && curr.sharing.autoShareChildren) {
      return curr;
    }
    curr = curr.parentId ? map.get(curr.parentId) : undefined;
  }
  return null;
}

export function getEffectiveFolderSharing(
  folder: ProjectFolder,
  folders: ProjectFolder[],
): EffectiveSharing {
  if (!folder.sharing) {
    const ancestor = findAutoShareFolder(folders, folder.parentId);
    if (ancestor && ancestor.sharing) {
      return {
        mode: 'team',
        members: ancestor.sharing.members,
        isInherited: true,
        isCustomOverride: false,
        sourceFolder: ancestor,
        needsSelection: false,
        autoShareChildren: false,
      };
    }
    return {
      mode: 'private',
      members: [],
      isInherited: false,
      isCustomOverride: false,
      sourceFolder: null,
      needsSelection: true,
      autoShareChildren: false,
    };
  }

  return {
    mode: folder.sharing.mode,
    members: folder.sharing.mode === 'team' ? folder.sharing.members : [],
    isInherited: false,
    isCustomOverride: false,
    sourceFolder: null,
    needsSelection: false,
    autoShareChildren: folder.sharing.mode === 'team' && folder.sharing.autoShareChildren,
  };
}

export function getEffectiveProjectSharing(
  project: Project,
  folders: ProjectFolder[],
): EffectiveSharing {
  const autoFolder = findAutoShareFolder(folders, project.folderId);

  if (!project.sharing) {
    return {
      mode: autoFolder ? 'team' : 'private',
      members: autoFolder?.sharing?.members ?? [],
      isInherited: Boolean(autoFolder),
      isCustomOverride: false,
      sourceFolder: autoFolder,
      needsSelection: true,
    };
  }

  if (project.sharing.mode === 'inherit') {
    if (autoFolder?.sharing) {
      return {
        mode: 'team',
        members: autoFolder.sharing.members,
        isInherited: true,
        isCustomOverride: false,
        sourceFolder: autoFolder,
        needsSelection: false,
      };
    }
    // Folder no longer auto-shares (or project moved to Unfiled)
    return {
      mode: 'private',
      members: [],
      isInherited: false,
      isCustomOverride: false,
      sourceFolder: null,
      needsSelection: false,
    };
  }

  if (project.sharing.mode === 'private') {
    return {
      mode: 'private',
      members: [],
      isInherited: false,
      isCustomOverride: Boolean(autoFolder),
      sourceFolder: autoFolder,
      needsSelection: false,
    };
  }

  return {
    mode: 'team',
    members: project.sharing.members,
    isInherited: false,
    isCustomOverride: Boolean(autoFolder),
    sourceFolder: autoFolder,
    needsSelection: false,
  };
}

export function formatSharingBadge(effective: EffectiveSharing): string {
  if (effective.needsSelection) return 'Set sharing';
  if (effective.mode === 'private') {
    return effective.isCustomOverride ? 'Private (override)' : 'Private';
  }
  const count = effective.members.length;
  const peopleLabel = count === 1 ? '1 person' : `${count} people`;
  if (effective.isInherited && effective.sourceFolder) {
    return `Shared · ${peopleLabel}`;
  }
  if (effective.isCustomOverride) {
    return `Custom · ${peopleLabel}`;
  }
  return count > 0 ? `Shared · ${peopleLabel}` : 'Shared';
}

export function formatAccessSummaryText(
  title: string,
  kind: 'Project' | 'Folder',
  effective: EffectiveSharing,
): string {
  const lines: string[] = [`${kind}: ${title}`];
  if (effective.mode === 'private') {
    lines.push(
      effective.isCustomOverride
        ? 'Access: Private (custom override — not inherited from parent folder)'
        : 'Access: Private (Only me)',
    );
  } else {
    const header = effective.isInherited && effective.sourceFolder
      ? `Access: Shared via folder "${effective.sourceFolder.name}"`
      : effective.isCustomOverride
        ? 'Access: Custom team sharing (overrides folder default)'
        : 'Access: Shared with team';
    lines.push(header);
    if (effective.autoShareChildren) {
      lines.push('Auto-share: Enabled for items inside this folder');
    }
    if (effective.members.length === 0) {
      lines.push('Members: None selected yet');
    } else {
      lines.push('Members:');
      for (const m of effective.members) {
        const emailPart = m.email ? ` <${m.email}>` : '';
        lines.push(`- ${m.name}${emailPart} (${m.role === 'editor' ? 'Can edit' : 'Can view'})`);
      }
    }
  }
  return lines.join('\n');
}

export function downloadSharedProjectBundle(
  project: Project,
  folders: ProjectFolder[],
): void {
  const effective = getEffectiveProjectSharing(project, folders);
  const payload = {
    app: 'seamless',
    bundleType: 'shared_project',
    version: 6,
    exportedAt: new Date().toISOString(),
    sharing: effective,
    folders: project.folderId
      ? folders.filter((f) => f.id === project.folderId)
      : [],
    projects: [project],
  };
  triggerJsonDownload(payload, `seamless-share-${slugify(project.title)}`);
}

export function downloadSharedFolderBundle(
  folder: ProjectFolder,
  folders: ProjectFolder[],
  projects: Project[],
): void {
  const subtreeIds = getFolderSubtreeIds(folders, folder.id);
  const includedFolders = folders.filter((f) => subtreeIds.has(f.id));
  const includedProjects = projects.filter((p) => p.folderId && subtreeIds.has(p.folderId));
  const effective = getEffectiveFolderSharing(folder, folders);
  const payload = {
    app: 'seamless',
    bundleType: 'shared_folder',
    version: 6,
    exportedAt: new Date().toISOString(),
    rootFolderId: folder.id,
    sharing: effective,
    folders: includedFolders,
    projects: includedProjects,
  };
  triggerJsonDownload(payload, `seamless-folder-${slugify(folder.name)}`);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'item'
  );
}

function triggerJsonDownload(payload: unknown, filenameBase: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${filenameBase}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
