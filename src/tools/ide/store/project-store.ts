import { create } from "zustand";

import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { storageFailure } from "@/tools/ide/lib/storage-result";
import { isRecord, readJson } from "@/tools/ide/lib/persistence";

const PROJECT_STORAGE_KEY = "retro-asm-ide:projects";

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
  /** All saved projects */
  projects: Project[];
  /** Currently active project (null = single-file mode) */
  activeProjectId: string | null;
  /** Currently open file within the project */
  activeFileName: string | null;

  // Actions
  createProject: (name: string, machineId: string) => string;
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
  updateFileContent: (projectId: string, name: string, content: string) => void;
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

const isProjectList = (v: unknown): v is Project[] => Array.isArray(v) && v.every(isProject);

/** Runs when the module is evaluated, so a corrupt record must become "no projects", never a throw. */
function loadProjects(): Project[] {
  return readJson(PROJECT_STORAGE_KEY, isProjectList) ?? [];
}

function saveProjects(projects: Project[]) {
  try {
    localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(projects));
  } catch (e) {
    reportStorageFailure(storageFailure(e), "your projects");
  }
}

const newProjectId = () => `p${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: loadProjects(),
  activeProjectId: null,
  activeFileName: null,

  createProject: (name, machineId) => {
    const id = newProjectId();
    const project: Project = {
      id,
      name,
      machineId,
      files: [{ name: "main.asm", content: `; ${name}\n; Machine: ${machineId}\n\n        .ORG    0x4000\n\nSTART:\n\n` }],
      mainFile: "main.asm",
      createdAt: Date.now(),
      updatedAt: Date.now(),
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
    const project = get().projects.find((p) => p.id === id);
    set({
      activeProjectId: id,
      activeFileName: project?.mainFile ?? project?.files[0]?.name ?? null,
    });
  },

  setActiveFile: (name) => set({ activeFileName: name }),

  addFile: (projectId, name, content = "") => {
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
    set((s) => {
      const projects = s.projects.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          files: p.files.map((f) => f.name === name ? { ...f, content } : f),
          updatedAt: Date.now(),
        };
      });
      saveProjects(projects);
      return { projects };
    });
  },

  getActiveProject: () => {
    const { projects, activeProjectId } = get();
    return projects.find((p) => p.id === activeProjectId) ?? null;
  },

  getFileContent: (projectId, name) => {
    const project = get().projects.find((p) => p.id === projectId);
    return project?.files.find((f) => f.name === name)?.content ?? null;
  },

  persist: () => saveProjects(get().projects),
}));
