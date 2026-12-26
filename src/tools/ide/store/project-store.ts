import { create } from "zustand";

import { reportDiscarded, reportStorageFailure } from "@/tools/ide/lib/storage-report";
import type { StorageResult } from "@/core/lib/storage/storageErrors";
import { isRecord } from "@/core/lib/guards";
import { readJsonList, writeJson } from "@/tools/ide/lib/persistence";
import { IDE_STORAGE_KEY_PROJECTS } from "@/tools/ide/lib/storage/keys";
import { newId } from "@/core/lib/id";


export interface ProjectFile {
  name: string;
  content: string;
}

export interface Project {
  id: string;
  name: string;
  machineId: string;
  files: ProjectFile[];
  mainFile: string;
  createdAt: number;
  updatedAt: number;
}

interface ProjectState {
  /** All saved projects. None until `hydrate` has read them. */
  projects: Project[];
  /** Whether the stored projects have been read. */
  hydrated: boolean;
  /**
   * Read the stored projects, once. The page asks as it starts, as it does
   * for the editor and the layout. Every action here asks first as well: one
   * that writes the list writes all of it, and would otherwise write it
   * without the projects that had not been read yet.
   */
  hydrate: () => void;
  /** Currently active project (null = single-file mode) */
  activeProjectId: string | null;
  /** Currently open file within the project */
  activeFileName: string | null;

  // Actions
  /** `mainSource` is what main.asm starts with; without it, the project's name and machine alone. */
  createProject: (name: string, machineId: string, mainSource?: string) => string;
  /** Add a project whose files already exist — an import — and make it active. */
  importProject: (
    meta: { name: string; machineId: string; mainFile: string; createdAt: number },
    files: ProjectFile[],
  ) => string;
  deleteProject: (id: string) => void;
  setActiveProject: (id: string | null) => void;
  setActiveFile: (name: string) => void;
  addFile: (projectId: string, name: string, content?: string) => void;
  deleteFile: (projectId: string, name: string) => void;
  renameFile: (projectId: string, oldName: string, newName: string) => void;
  /**
   * Write the editor's text into a file. The result is the caller's to report:
   * this is the editor's save, and it says "not saved" in its own words.
   */
  updateFileContent: (projectId: string, name: string, content: string) => StorageResult;
  getActiveProject: () => Project | null;
  getFileContent: (projectId: string, name: string) => string | null;
  persist: () => void;
}

function isProjectFile(v: unknown): v is ProjectFile {
  return isRecord(v) && typeof v.name === "string" && typeof v.content === "string";
}

export function isProject(v: unknown): v is Project {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.machineId === "string" &&
    Array.isArray(v.files) &&
    v.files.every(isProjectFile) &&
    typeof v.mainFile === "string" &&
    typeof v.createdAt === "number" &&
    typeof v.updatedAt === "number"
  );
}

/**
 * Runs as the page starts, so a corrupt record must never throw.
 *
 * Read project by project: checked as one list, a single damaged project made
 * all of them "no projects", and the next save wrote that over the lot.
 */
function loadProjects(): Project[] {
  const stored = readJsonList(IDE_STORAGE_KEY_PROJECTS, isProject);
  reportDiscarded(stored, "saved project", "saved projects");
  return stored.items;
}

function writeProjects(projects: Project[]): StorageResult {
  return writeJson(IDE_STORAGE_KEY_PROJECTS, projects);
}

function saveProjects(projects: Project[]) {
  reportStorageFailure(writeProjects(projects), "your projects", { plural: true });
}

const newProjectId = () => newId();

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  hydrated: false,
  activeProjectId: null,
  activeFileName: null,

  hydrate: () => {
    if (!get().hydrated) set({ projects: loadProjects(), hydrated: true });
  },

  createProject: (name, machineId, mainSource = `; ${name}\n; Machine: ${machineId}\n\n`) => {
    get().hydrate();
    const id = newProjectId();
    // One reading of the clock: a project nobody has touched was not updated after it was made.
    const now = Date.now();
    const project: Project = {
      id,
      name,
      machineId,
      // What it starts with is the caller's to say: this store does not know where a machine loads a program.
      files: [{ name: "main.asm", content: mainSource }],
      mainFile: "main.asm",
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const projects = [...s.projects, project];
      saveProjects(projects);
      return { projects, activeProjectId: id, activeFileName: "main.asm" };
    });
    return id;
  },

  // Built directly: createProject pre-seeds main.asm and addFile refuses an existing
  // name, so routing an import through them would silently drop the archive's main file.
  importProject: (meta, files) => {
    get().hydrate();
    const id = newProjectId();
    const project: Project = {
      id,
      name: meta.name,
      machineId: meta.machineId,
      files: files.map((f) => ({ ...f })),
      mainFile: meta.mainFile,
      createdAt: meta.createdAt,
      updatedAt: Date.now(),
    };
    set((s) => {
      const projects = [...s.projects, project];
      saveProjects(projects);
      return { projects, activeProjectId: id, activeFileName: project.mainFile };
    });
    return id;
  },

  deleteProject: (id) => {
    get().hydrate();
    set((s) => {
      const projects = s.projects.filter((p) => p.id !== id);
      saveProjects(projects);
      return {
        projects,
        activeProjectId: s.activeProjectId === id ? null : s.activeProjectId,
        activeFileName: s.activeProjectId === id ? null : s.activeFileName,
      };
    });
  },

  setActiveProject: (id) => {
    get().hydrate();
    const project = get().projects.find((p) => p.id === id);
    set({
      activeProjectId: id,
      activeFileName: project?.mainFile ?? project?.files[0]?.name ?? null,
    });
  },

  setActiveFile: (name) => set({ activeFileName: name }),

  addFile: (projectId, name, content = "") => {
    get().hydrate();
    set((s) => {
      const projects = s.projects.map((p) => {
        if (p.id !== projectId) return p;
        if (p.files.some((f) => f.name === name)) return p;
        return { ...p, files: [...p.files, { name, content }], updatedAt: Date.now() };
      });
      saveProjects(projects);
      return { projects };
    });
  },

  deleteFile: (projectId, name) => {
    get().hydrate();
    set((s) => {
      const projects = s.projects.map((p) => {
        if (p.id !== projectId) return p;
        return { ...p, files: p.files.filter((f) => f.name !== name), updatedAt: Date.now() };
      });
      saveProjects(projects);
      return { projects };
    });
  },

  renameFile: (projectId, oldName, newName) => {
    get().hydrate();
    set((s) => {
      const projects = s.projects.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          files: p.files.map((f) => f.name === oldName ? { ...f, name: newName } : f),
          mainFile: p.mainFile === oldName ? newName : p.mainFile,
          updatedAt: Date.now(),
        };
      });
      saveProjects(projects);
      return {
        projects,
        activeFileName: s.activeFileName === oldName ? newName : s.activeFileName,
      };
    });
  },

  updateFileContent: (projectId, name, content) => {
    get().hydrate();
    const projects = get().projects.map((p) => {
      if (p.id !== projectId) return p;
      return {
        ...p,
        files: p.files.map((f) => f.name === name ? { ...f, content } : f),
        updatedAt: Date.now(),
      };
    });
    // The text is kept in memory either way: it is the user's latest, and a
    // later write - with room freed - stores it.
    set({ projects });
    return writeProjects(projects);
  },

  getActiveProject: () => {
    get().hydrate();
    const { projects, activeProjectId } = get();
    return projects.find((p) => p.id === activeProjectId) ?? null;
  },

  getFileContent: (projectId, name) => {
    get().hydrate();
    const project = get().projects.find((p) => p.id === projectId);
    return project?.files.find((f) => f.name === name)?.content ?? null;
  },

  persist: () => {
    get().hydrate();
    saveProjects(get().projects);
  },
}));
