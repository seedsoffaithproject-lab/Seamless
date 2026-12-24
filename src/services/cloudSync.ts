import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  FolderSharingSettings,
  Project,
  ProjectFolder,
  ProjectSharingSettings,
  ShareMember,
  TeamMember,
} from '../types/project';
import {
  getEffectiveFolderSharing,
  getEffectiveProjectSharing,
  normalizeFolderSharing,
  normalizeProjectSharing,
  normalizeTeamMembers,
} from '../utils/sharing';
import { OperationType, db, handleFirestoreError } from './firebaseClient';

const MAX_SHARED_EMAILS = 50;
const MAX_TASKS = 500;
const MAX_LINKS = 100;
const MAX_FILES = 100;
const MAX_RISKS = 50;
const MAX_NOTES_LENGTH = 100_000;
const MAX_LIST_QUERY = 100;

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function normalizeEmail(raw: string | undefined | null): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function deriveAccessEmailLists(members: ShareMember[]): {
  viewerEmails: string[];
  editorEmails: string[];
  sharedEmails: string[];
} {
  const viewers = new Set<string>();
  const editors = new Set<string>();
  for (const m of members) {
    const email = normalizeEmail(m.email);
    if (!email || email.length < 3 || email.length > 254 || !email.includes('@')) continue;
    if (m.role === 'editor') {
      editors.add(email);
      viewers.delete(email);
    } else if (!editors.has(email)) {
      viewers.add(email);
    }
  }
  const editorEmails = Array.from(editors).slice(0, MAX_SHARED_EMAILS);
  const viewerEmails = Array.from(viewers).slice(0, MAX_SHARED_EMAILS);
  const sharedEmails = Array.from(new Set([...editorEmails, ...viewerEmails])).slice(
    0,
    MAX_SHARED_EMAILS,
  );
  return { viewerEmails, editorEmails, sharedEmails };
}

function sanitizeOptionalId(id: string | null | undefined): string | null {
  if (!id || typeof id !== 'string') return null;
  const trimmed = id.trim();
  return isValidFirestoreId(trimmed) ? trimmed : null;
}

function sanitizeShareMembersForCloud(members: ShareMember[] | undefined): ShareMember[] {
  if (!Array.isArray(members)) return [];
  return members.slice(0, MAX_SHARED_EMAILS).map((m) => ({
    id: String(m.id || '').slice(0, 128),
    name: String(m.name || 'Teammate').slice(0, 120),
    email: normalizeEmail(m.email).slice(0, 254),
    role: m.role === 'editor' ? 'editor' : 'viewer',
  }));
}

function sanitizeFolderSharingForCloud(sharing?: FolderSharingSettings): FolderSharingSettings {
  if (!sharing) {
    return { mode: 'private', autoShareChildren: false, members: [] };
  }
  return {
    mode: sharing.mode === 'team' ? 'team' : 'private',
    autoShareChildren: sharing.mode === 'team' ? Boolean(sharing.autoShareChildren) : false,
    members: sharing.mode === 'team' ? sanitizeShareMembersForCloud(sharing.members) : [],
  };
}

function sanitizeProjectSharingForCloud(
  sharing?: ProjectSharingSettings,
): ProjectSharingSettings | null {
  if (!sharing) return null;
  return {
    mode: sharing.mode === 'team' ? 'team' : sharing.mode === 'inherit' ? 'inherit' : 'private',
    members: sharing.mode === 'team' ? sanitizeShareMembersForCloud(sharing.members) : [],
  };
}

function buildFolderContentPayload(
  ownerName: string,
  folder: ProjectFolder,
  allFolders: ProjectFolder[],
) {
  const effective = getEffectiveFolderSharing(folder, allFolders);
  const access = effective.mode === 'team' ? deriveAccessEmailLists(effective.members) : {
    viewerEmails: [],
    editorEmails: [],
    sharedEmails: [],
  };

  return {
    ownerName: (ownerName || 'Owner').slice(0, 120),
    name: (folder.name.trim() || 'Untitled Folder').slice(0, 120),
    color: ['slate', 'blue', 'purple', 'rose', 'emerald', 'amber'].includes(folder.color)
      ? folder.color
      : 'blue',
    parentId: sanitizeOptionalId(folder.parentId),
    sharing: sanitizeFolderSharingForCloud(folder.sharing),
    viewerEmails: access.viewerEmails,
    editorEmails: access.editorEmails,
    sharedEmails: access.sharedEmails,
  };
}

function buildProjectContentFields(project: Project) {
  return stripUndefinedDeep({
    title: (project.title.trim() || 'Untitled Project').slice(0, 200),
    status: ['Planning', 'In Progress', 'On Hold', 'Completed'].includes(project.status)
      ? project.status
      : 'Planning',
    presetDetails: project.presetDetails ?? {},
    budget: {
      enabled: Boolean(project.budget?.enabled),
      totalBudget: Number(project.budget?.totalBudget) || 0,
      items: Array.isArray(project.budget?.items) ? project.budget.items.slice(0, 250) : [],
    },
    supplies: {
      enabled: Boolean(project.supplies?.enabled),
      items: Array.isArray(project.supplies?.items) ? project.supplies.items.slice(0, 250) : [],
    },
    tasks: Array.isArray(project.tasks) ? project.tasks.slice(0, MAX_TASKS) : [],
    notesContent: (project.notesContent ?? '').slice(0, MAX_NOTES_LENGTH),
    links: Array.isArray(project.links) ? project.links.slice(0, MAX_LINKS) : [],
    files: Array.isArray(project.files) ? project.files.slice(0, MAX_FILES) : [],
    lastRisks: Array.isArray(project.lastRisks) ? project.lastRisks.slice(0, MAX_RISKS) : [],
    updatedAtClient: (project.updatedAt || new Date().toISOString()).slice(0, 40),
  });
}

function buildProjectOwnerFields(
  ownerName: string,
  project: Project,
  allFolders: ProjectFolder[],
) {
  const effective = getEffectiveProjectSharing(project, allFolders);
  const access =
    effective.mode === 'team'
      ? deriveAccessEmailLists(effective.members)
      : { viewerEmails: [], editorEmails: [], sharedEmails: [] };

  return {
    ...buildProjectContentFields(project),
    ownerName: (ownerName || 'Owner').slice(0, 120),
    category: ['Event', 'Creative', 'Project', 'Task', 'Other'].includes(project.category)
      ? project.category
      : 'Project',
    folderId: sanitizeOptionalId(project.folderId),
    sharing: sanitizeProjectSharingForCloud(project.sharing),
    viewerEmails: access.viewerEmails,
    editorEmails: access.editorEmails,
    sharedEmails: access.sharedEmails,
  };
}

export async function saveCloudUserConfig(
  uid: string,
  displayName: string,
  teamMembers: TeamMember[],
): Promise<void> {
  if (!isValidFirestoreId(uid)) return;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safeMembers = teamMembers.slice(0, MAX_SHARED_EMAILS).map((m) => ({
    id: String(m.id || '').slice(0, 128),
    name: String(m.name || 'Teammate').slice(0, 120),
    email: normalizeEmail(m.email).slice(0, 254),
    defaultRole: m.defaultRole === 'editor' ? 'editor' : 'viewer',
  }));
  const safeName = (displayName || 'Workspace Owner').slice(0, 120);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        displayName: safeName,
        teamMembers: safeMembers,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: safeName,
        teamMembers: safeMembers,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudFolder(
  uid: string,
  ownerName: string,
  folder: ProjectFolder,
  allFolders: ProjectFolder[],
): Promise<void> {
  if (!isValidFirestoreId(uid) || !isValidFirestoreId(folder.id)) return;
  if (folder.cloudOwnerId && folder.cloudOwnerId !== uid) return;

  const path = `folders/${folder.id}`;
  const ref = doc(db, 'folders', folder.id);
  const content = buildFolderContentPayload(ownerName, folder, allFolders);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: folder.id,
        ownerId: uid,
        ...content,
        createdAtClient: (folder.createdAt || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      if (existingData.ownerId !== uid) return;
      await updateDoc(ref, {
        ...content,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudFolder(uid: string, folderId: string): Promise<void> {
  if (!isValidFirestoreId(uid) || !isValidFirestoreId(folderId)) return;
  const path = `folders/${folderId}`;
  try {
    await deleteDoc(doc(db, 'folders', folderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudProject(
  uid: string,
  ownerName: string,
  project: Project,
  allFolders: ProjectFolder[],
): Promise<void> {
  if (!isValidFirestoreId(uid) || !isValidFirestoreId(project.id)) return;
  if (project.cloudRole === 'viewer') return;

  const path = `projects/${project.id}`;
  const ref = doc(db, 'projects', project.id);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      if (project.cloudOwnerId && project.cloudOwnerId !== uid) return;
      await setDoc(ref, {
        id: project.id,
        ownerId: uid,
        ...buildProjectOwnerFields(ownerName, project, allFolders),
        createdAtClient: (project.createdAt || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingData = snap.data();
    if (existingData.ownerId === uid) {
      await updateDoc(ref, {
        ...buildProjectOwnerFields(ownerName, project, allFolders),
        updatedAt: serverTimestamp(),
      });
    } else {
      // Tier 2: Shared Editor — content fields only (rules strictly enforce this)
      await updateDoc(ref, {
        ...buildProjectContentFields(project),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudProject(uid: string, projectId: string): Promise<void> {
  if (!isValidFirestoreId(uid) || !isValidFirestoreId(projectId)) return;
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadLocalWorkspaceToCloud(
  user: User,
  projects: Project[],
  folders: ProjectFolder[],
  teamMembers: TeamMember[],
): Promise<{ foldersUploaded: number; projectsUploaded: number }> {
  const uid = user.uid;
  const ownerName = user.displayName || user.email || 'Owner';

  await saveCloudUserConfig(uid, ownerName, teamMembers);

  const ownedFolders = folders.filter((f) => !f.cloudOwnerId || f.cloudOwnerId === uid);
  for (const folder of ownedFolders) {
    await upsertCloudFolder(uid, ownerName, folder, folders);
  }

  const ownedOrEditableProjects = projects.filter(
    (p) => !p.cloudOwnerId || p.cloudOwnerId === uid || p.cloudRole === 'editor',
  );
  for (const project of ownedOrEditableProjects) {
    await upsertCloudProject(uid, ownerName, project, folders);
  }

  return {
    foldersUploaded: ownedFolders.length,
    projectsUploaded: ownedOrEditableProjects.length,
  };
}

function mapCloudFolder(
  raw: Record<string, unknown>,
  uid: string,
  userEmail: string,
): ProjectFolder {
  const ownerId = typeof raw.ownerId === 'string' ? raw.ownerId : '';
  const editorEmails = Array.isArray(raw.editorEmails) ? (raw.editorEmails as string[]) : [];
  const cloudRole: 'owner' | 'editor' | 'viewer' =
    ownerId === uid ? 'owner' : editorEmails.includes(userEmail) ? 'editor' : 'viewer';

  return {
    id: String(raw.id || ''),
    name: typeof raw.name === 'string' ? raw.name : 'Untitled Folder',
    color: (typeof raw.color === 'string' ? raw.color : 'blue') as ProjectFolder['color'],
    parentId: typeof raw.parentId === 'string' && raw.parentId ? raw.parentId : null,
    sharing: normalizeFolderSharing(raw.sharing),
    createdAt:
      typeof raw.createdAtClient === 'string' && raw.createdAtClient
        ? raw.createdAtClient
        : new Date().toISOString(),
    cloudOwnerId: ownerId,
    cloudOwnerName: typeof raw.ownerName === 'string' ? raw.ownerName : undefined,
    cloudRole,
  };
}

function mapCloudProject(
  raw: Record<string, unknown>,
  uid: string,
  userEmail: string,
): Project {
  const ownerId = typeof raw.ownerId === 'string' ? raw.ownerId : '';
  const editorEmails = Array.isArray(raw.editorEmails) ? (raw.editorEmails as string[]) : [];
  const cloudRole: 'owner' | 'editor' | 'viewer' =
    ownerId === uid ? 'owner' : editorEmails.includes(userEmail) ? 'editor' : 'viewer';

  return {
    id: String(raw.id || ''),
    title: typeof raw.title === 'string' ? raw.title : 'Untitled Project',
    category: (typeof raw.category === 'string' ? raw.category : 'Project') as Project['category'],
    status: (typeof raw.status === 'string' ? raw.status : 'Planning') as Project['status'],
    folderId: typeof raw.folderId === 'string' && raw.folderId ? raw.folderId : null,
    presetDetails: (raw.presetDetails ?? {}) as Project['presetDetails'],
    budget: (raw.budget ?? { enabled: false, totalBudget: 0, items: [] }) as Project['budget'],
    supplies: (raw.supplies ?? { enabled: false, items: [] }) as Project['supplies'],
    tasks: Array.isArray(raw.tasks) ? (raw.tasks as Project['tasks']) : [],
    notesContent: typeof raw.notesContent === 'string' ? raw.notesContent : '',
    links: Array.isArray(raw.links) ? (raw.links as Project['links']) : [],
    files: Array.isArray(raw.files) ? (raw.files as Project['files']) : [],
    lastRisks: Array.isArray(raw.lastRisks) ? (raw.lastRisks as Project['lastRisks']) : [],
    sharing: normalizeProjectSharing(raw.sharing),
    createdAt:
      typeof raw.createdAtClient === 'string' && raw.createdAtClient
        ? raw.createdAtClient
        : new Date().toISOString(),
    updatedAt:
      typeof raw.updatedAtClient === 'string' && raw.updatedAtClient
        ? raw.updatedAtClient
        : new Date().toISOString(),
    cloudOwnerId: ownerId,
    cloudOwnerName: typeof raw.ownerName === 'string' ? raw.ownerName : undefined,
    cloudRole,
  };
}

export interface CloudSnapshotPayload {
  folders: ProjectFolder[];
  projects: Project[];
  teamMembers: TeamMember[] | null;
  ownedProjectCount: number;
  sharedProjectCount: number;
  ownedFolderCount: number;
  sharedFolderCount: number;
}

export function subscribeToCloudWorkspace(
  user: User,
  onUpdate: (payload: CloudSnapshotPayload) => void,
  onError: (friendlyMessage: string) => void,
): () => void {
  const uid = user.uid;
  const email = normalizeEmail(user.email);

  let ownedFolders = new Map<string, ProjectFolder>();
  let sharedFolders = new Map<string, ProjectFolder>();
  let ownedProjects = new Map<string, Project>();
  let sharedProjects = new Map<string, Project>();
  let teamMembers: TeamMember[] | null = null;

  const emit = () => {
    const folderMap = new Map<string, ProjectFolder>();
    for (const [id, f] of sharedFolders) folderMap.set(id, f);
    for (const [id, f] of ownedFolders) folderMap.set(id, f);

    const projectMap = new Map<string, Project>();
    for (const [id, p] of sharedProjects) projectMap.set(id, p);
    for (const [id, p] of ownedProjects) projectMap.set(id, p);

    const mergedFolders = Array.from(folderMap.values());
    const mergedProjects = Array.from(projectMap.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );

    const sharedOnlyProjects = Array.from(sharedProjects.keys()).filter(
      (id) => !ownedProjects.has(id),
    ).length;
    const sharedOnlyFolders = Array.from(sharedFolders.keys()).filter(
      (id) => !ownedFolders.has(id),
    ).length;

    onUpdate({
      folders: mergedFolders,
      projects: mergedProjects,
      teamMembers,
      ownedProjectCount: ownedProjects.size,
      sharedProjectCount: sharedOnlyProjects,
      ownedFolderCount: ownedFolders.size,
      sharedFolderCount: sharedOnlyFolders,
    });
  };

  const reportError = (error: unknown, path: string, op: OperationType) => {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('quota exceeded')) {
      onError(
        'Daily Firebase free-tier quota was reached. Live updates will resume when the quota resets at midnight Pacific.',
      );
    } else if (msg.toLowerCase().includes('permission')) {
      onError('Missing permission to access some cloud items. Check your verified Google account email.');
    } else {
      onError('Live sync ran into a connection issue. Retrying automatically.');
    }
    try {
      handleFirestoreError(error, op, path);
    } catch {
      // Structured error already logged via console.error inside handleFirestoreError
    }
  };

  const unsubs: Unsubscribe[] = [];

  // 1. User private config / team directory
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          teamMembers = normalizeTeamMembers(data.teamMembers);
        }
        emit();
      },
      (error) => reportError(error, `users/${uid}`, OperationType.GET),
    ),
  );

  // 2. Owned folders
  unsubs.push(
    onSnapshot(
      query(collection(db, 'folders'), where('ownerId', '==', uid), limit(MAX_LIST_QUERY)),
      (snap) => {
        const next = new Map<string, ProjectFolder>();
        snap.forEach((docSnap) => {
          next.set(docSnap.id, mapCloudFolder(docSnap.data(), uid, email));
        });
        ownedFolders = next;
        emit();
      },
      (error) => reportError(error, 'folders', OperationType.LIST),
    ),
  );

  // 3. Shared folders (where user's verified email is listed in sharedEmails)
  if (email) {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'folders'),
          where('sharedEmails', 'array-contains', email),
          limit(MAX_LIST_QUERY),
        ),
        (snap) => {
          const next = new Map<string, ProjectFolder>();
          snap.forEach((docSnap) => {
            next.set(docSnap.id, mapCloudFolder(docSnap.data(), uid, email));
          });
          sharedFolders = next;
          emit();
        },
        (error) => reportError(error, 'folders', OperationType.LIST),
      ),
    );
  }

  // 4. Owned projects
  unsubs.push(
    onSnapshot(
      query(collection(db, 'projects'), where('ownerId', '==', uid), limit(MAX_LIST_QUERY)),
      (snap) => {
        const next = new Map<string, Project>();
        snap.forEach((docSnap) => {
          next.set(docSnap.id, mapCloudProject(docSnap.data(), uid, email));
        });
        ownedProjects = next;
        emit();
      },
      (error) => reportError(error, 'projects', OperationType.LIST),
    ),
  );

  // 5. Shared projects
  if (email) {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'projects'),
          where('sharedEmails', 'array-contains', email),
          limit(MAX_LIST_QUERY),
        ),
        (snap) => {
          const next = new Map<string, Project>();
          snap.forEach((docSnap) => {
            next.set(docSnap.id, mapCloudProject(docSnap.data(), uid, email));
          });
          sharedProjects = next;
          emit();
        },
        (error) => reportError(error, 'projects', OperationType.LIST),
      ),
    );
  }

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
