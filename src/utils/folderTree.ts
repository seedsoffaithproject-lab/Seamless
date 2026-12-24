import type { Project, ProjectFolder } from '../types/project';

/** Return the ordered breadcrumb chain from root down to `folderId`. */
export function getFolderBreadcrumbs(
  folders: ProjectFolder[],
  folderId: string | null | undefined,
): ProjectFolder[] {
  if (!folderId) return [];
  const map = new Map(folders.map((f) => [f.id, f]));
  const chain: ProjectFolder[] = [];
  const visited = new Set<string>();
  let curr = map.get(folderId);
  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    chain.unshift(curr);
    curr = curr.parentId ? map.get(curr.parentId) : undefined;
  }
  return chain;
}

/** Return `"Parent / Child"` path label for a folder. */
export function getFolderPathLabel(
  folders: ProjectFolder[],
  folderId: string | null | undefined,
): string {
  const chain = getFolderBreadcrumbs(folders, folderId);
  return chain.map((f) => f.name).join(' / ');
}

/** Return direct child folders of `parentId` (`null` means top-level root). */
export function getChildFolders(
  folders: ProjectFolder[],
  parentId: string | null,
): ProjectFolder[] {
  const validIds = new Set(folders.map((f) => f.id));
  return folders.filter((f) => {
    const normalizedParent = f.parentId && validIds.has(f.parentId) ? f.parentId : null;
    return normalizedParent === parentId;
  });
}

/** Collect a folder's id plus all nested descendant folder ids (cycle-safe). */
export function getFolderSubtreeIds(
  folders: ProjectFolder[],
  rootFolderId: string,
): Set<string> {
  const result = new Set<string>([rootFolderId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        changed = true;
      }
    }
  }
  return result;
}

/** Count projects located directly inside `folderId` or any of its nested subfolders. */
export function getRecursiveProjectCount(
  folders: ProjectFolder[],
  projects: Project[],
  folderId: string,
): number {
  const subtree = getFolderSubtreeIds(folders, folderId);
  return projects.filter((p) => p.folderId && subtree.has(p.folderId)).length;
}

/** Count direct child subfolders inside `folderId`. */
export function getDirectSubfolderCount(
  folders: ProjectFolder[],
  folderId: string,
): number {
  return folders.filter((f) => f.parentId === folderId).length;
}

/** Produce depth-first ordered folder list with nesting depth and path label for dropdowns. */
export function flattenFolderTree(
  folders: ProjectFolder[],
  excludeIds?: Set<string>,
): Array<{ folder: ProjectFolder; depth: number; pathLabel: string }> {
  const result: Array<{ folder: ProjectFolder; depth: number; pathLabel: string }> = [];
  const visited = new Set<string>();

  const walk = (parentId: string | null, depth: number, prefix: string[]) => {
    const children = getChildFolders(folders, parentId).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const child of children) {
      if (visited.has(child.id)) continue;
      if (excludeIds?.has(child.id)) continue;
      visited.add(child.id);
      const nextPath = [...prefix, child.name];
      result.push({
        folder: child,
        depth,
        pathLabel: nextPath.join(' / '),
      });
      walk(child.id, depth + 1, nextPath);
    }
  };

  walk(null, 0, []);
  return result;
}
