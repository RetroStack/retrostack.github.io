"use client";

import { useState, useCallback } from "react";
import TextPromptModal from "./TextPromptModal";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { deleteProjectFileQuestion, deleteProjectQuestion } from "@/tools/ide/lib/confirm-questions";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { deleteProject, deleteProjectFile, openProjectFile, selectProject, startProject } from "@/tools/ide/lib/project-files";
import { exportActiveProject, pickProjectArchive } from "@/tools/ide/lib/project-transfer";
import { isImeComposing } from "@/core/lib/utils/composition";

export default function ProjectTree() {
  const projects = useProjectStore((s) => s.projects);
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  // The file the editor holds, which is what the tree marks as open.
  const openFile = useEditorStore((s) => s.projectFile);
  const { addFile } = useProjectStore();
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const handleCreate = useCallback(() => {
    if (!newProjectName.trim()) return;
    startProject(newProjectName.trim());
    setShowNewProject(false);
    setNewProjectName("");
  }, [newProjectName]);

  const handleOpenFile = useCallback((name: string) => {
    if (activeProject) openProjectFile(activeProject.id, name);
  }, [activeProject]);

  const [addFilePromptOpen, setAddFilePromptOpen] = useState(false);

  /** What a × asked to delete: a project, or one file of one. Nothing is deleted until the question is answered. */
  const [pendingDelete, setPendingDelete] = useState<{ projectId: string; project: string; file?: string } | null>(null);

  const confirmDelete = useCallback(() => {
    if (!pendingDelete) return;
    if (pendingDelete.file === undefined) deleteProject(pendingDelete.projectId);
    else deleteProjectFile(pendingDelete.projectId, pendingDelete.file);
    useToastStore.getState().addToast(`Deleted "${pendingDelete.file ?? pendingDelete.project}".`, "success");
    setPendingDelete(null);
  }, [pendingDelete]);

  const handleAddFile = useCallback(() => {
    if (!activeProject) return;
    setAddFilePromptOpen(true);
  }, [activeProject]);

  return (
    <div className="h-full flex flex-col bg-retro-navy/50 overflow-hidden text-xs">
      {addFilePromptOpen && activeProject && (
        <TextPromptModal
          title="Add File"
          label="File name"
          initialValue="utils.asm"
          confirmLabel="Add"
          onConfirm={(name) => addFile(activeProject.id, name)}
          onClose={() => setAddFilePromptOpen(false)}
        />
      )}
      <ConfirmDialog
        isOpen={pendingDelete !== null}
        {...(pendingDelete?.file === undefined
          ? deleteProjectQuestion(pendingDelete?.project ?? "")
          : deleteProjectFileQuestion(pendingDelete.file, pendingDelete.project))}
        variant="danger"
        layer="above-overlays"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
      {/* Header */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-retro-grid/50 shrink-0">
        <span className="text-text-muted font-medium flex-1">Projects</span>
        <button
          onClick={pickProjectArchive}
          className="text-text-muted hover:text-text-secondary text-[10px] px-1"
          title="Import project from ZIP"
        >
          ⤒
        </button>
        <button
          onClick={exportActiveProject}
          disabled={!activeProject}
          className="text-text-muted hover:text-text-secondary disabled:opacity-40 text-[10px] px-1"
          title="Export project as ZIP"
        >
          ⤓
        </button>
        <button
          onClick={() => setShowNewProject(true)}
          className="text-text-muted hover:text-text-secondary text-[10px] px-1"
          title="New project"
        >
          +
        </button>
      </div>

      {/* New project input */}
      {showNewProject && (
        <div className="flex gap-1 px-2 py-1 border-b border-retro-grid/50">
          <input
            autoFocus
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            onKeyDown={(e) => { if (isImeComposing(e)) return; if (e.key === "Enter") handleCreate(); if (e.key === "Escape") setShowNewProject(false); }}
            placeholder="Project name..."
            className="flex-1 bg-retro-dark text-text-primary text-[10px] px-1.5 py-0.5 rounded border border-retro-grid/50 outline-none"
          />
          <button onClick={handleCreate} className="px-1.5 py-0.5 text-[10px] bg-retro-cyan/30 text-white rounded">OK</button>
        </div>
      )}

      {/* Project list / file tree */}
      <div className="flex-1 overflow-y-auto">
        {projects.length === 0 && !showNewProject && (
          <div className="px-3 py-4 text-text-muted italic">
            No projects yet
          </div>
        )}

        {projects.map((project) => (
          <div key={project.id}>
            {/* Project header: the project's own button, and its delete button beside it */}
            <div
              className={`group flex items-center gap-1 px-2 py-1 ${
                activeProjectId === project.id ? "bg-retro-grid/30 text-white" : "text-text-muted hover:bg-retro-grid/30"
              }`}
            >
              <button
                type="button"
                onClick={() => selectProject(project.id)}
                aria-expanded={activeProjectId === project.id}
                className="flex-1 min-w-0 flex items-center gap-1 text-left cursor-pointer"
              >
                <span aria-hidden="true" className="text-[10px]">{activeProjectId === project.id ? "▼" : "▶"}</span>
                <span className="flex-1 truncate font-medium">{project.name}</span>
                <span className="text-[9px] text-text-muted">{project.machineId}</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete({ projectId: project.id, project: project.name })}
                className="text-text-muted hover:text-status-error opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                title={`Delete project "${project.name}"`}
                aria-label={`Delete project "${project.name}"`}
              >
                ×
              </button>
            </div>

            {/* Files */}
            {activeProjectId === project.id && (
              <div className="pl-4">
                {project.files.map((file) => {
                  const isOpen = openFile?.projectId === project.id && openFile.name === file.name;
                  return (
                  <div
                    key={file.name}
                    className={`flex items-center gap-1 px-2 py-0.5 group ${
                      isOpen ? "bg-status-info/15 text-status-info" : "text-text-muted hover:bg-retro-grid/30"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenFile(file.name)}
                      aria-current={isOpen}
                      className="flex-1 min-w-0 flex items-center gap-1 text-left cursor-pointer"
                    >
                      <span aria-hidden="true" className="text-text-muted text-[10px]">📄</span>
                      <span className="flex-1 truncate">{file.name}</span>
                      {file.name === project.mainFile && (
                        <span className="text-[8px] text-text-muted">main</span>
                      )}
                    </button>
                    {file.name !== project.mainFile && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ projectId: project.id, project: project.name, file: file.name })}
                        className="text-text-muted hover:text-status-error opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                        title={`Delete file "${file.name}"`}
                        aria-label={`Delete file "${file.name}"`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  );
                })}
                <button
                  onClick={handleAddFile}
                  className="w-full text-left px-2 py-0.5 text-text-muted hover:text-text-muted text-[10px]"
                >
                  + Add file
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
