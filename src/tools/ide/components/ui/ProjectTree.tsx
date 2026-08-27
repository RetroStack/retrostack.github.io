"use client";

import { useState, useCallback } from "react";
import TextPromptModal from "./TextPromptModal";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { exportActiveProject, pickProjectArchive } from "@/tools/ide/lib/project-transfer";

export default function ProjectTree() {
  const projects = useProjectStore((s) => s.projects);
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const activeFileName = useProjectStore((s) => s.activeFileName);
  const { createProject, deleteProject, setActiveProject, setActiveFile, addFile, deleteFile } = useProjectStore();
  const machineId = useEditorStore((s) => s.machineId);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const handleCreate = useCallback(() => {
    if (!newProjectName.trim()) return;
    const id = createProject(newProjectName.trim(), machineId);
    setActiveProject(id);
    setShowNewProject(false);
    setNewProjectName("");
  }, [newProjectName, machineId, createProject, setActiveProject]);

  const handleOpenFile = useCallback((name: string) => {
    if (!activeProject) return;
    setActiveFile(name);
    const file = activeProject.files.find((f) => f.name === name);
    if (file) {
      useEditorStore.getState().replaceSource(file.content, { fileName: name });
    }
  }, [activeProject, setActiveFile]);

  const [addFilePromptOpen, setAddFilePromptOpen] = useState(false);

  const handleAddFile = useCallback(() => {
    if (!activeProject) return;
    setAddFilePromptOpen(true);
  }, [activeProject]);

  return (
    <div className="h-full flex flex-col bg-[#1a1a2e] overflow-hidden text-xs">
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
      {/* Header */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-[#2a2a4a] shrink-0">
        <span className="text-gray-400 font-medium flex-1">Projects</span>
        <button
          onClick={pickProjectArchive}
          className="text-gray-500 hover:text-gray-300 text-[10px] px-1"
          title="Import project from ZIP"
        >
          ⤒
        </button>
        <button
          onClick={exportActiveProject}
          disabled={!activeProject}
          className="text-gray-500 hover:text-gray-300 disabled:opacity-40 text-[10px] px-1"
          title="Export project as ZIP"
        >
          ⤓
        </button>
        <button
          onClick={() => setShowNewProject(true)}
          className="text-gray-500 hover:text-gray-300 text-[10px] px-1"
          title="New project"
        >
          +
        </button>
      </div>

      {/* New project input */}
      {showNewProject && (
        <div className="flex gap-1 px-2 py-1 border-b border-[#2a2a4a]">
          <input
            autoFocus
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); if (e.key === "Escape") setShowNewProject(false); }}
            placeholder="Project name..."
            className="flex-1 bg-[#0a0a1a] text-gray-200 text-[10px] px-1.5 py-0.5 rounded border border-[#3a3a5a] outline-none"
          />
          <button onClick={handleCreate} className="px-1.5 py-0.5 text-[10px] bg-blue-700 text-white rounded">OK</button>
        </div>
      )}

      {/* Project list / file tree */}
      <div className="flex-1 overflow-y-auto">
        {projects.length === 0 && !showNewProject && (
          <div className="px-3 py-4 text-gray-500 italic">
            No projects yet
          </div>
        )}

        {projects.map((project) => (
          <div key={project.id}>
            {/* Project header */}
            <div
              onClick={() => setActiveProject(project.id)}
              className={`flex items-center gap-1 px-2 py-1 cursor-pointer ${
                activeProjectId === project.id ? "bg-[#2a2a4a] text-white" : "text-gray-400 hover:bg-[#2a2a4a]/50"
              }`}
            >
              <span className="text-[10px]">{activeProjectId === project.id ? "▼" : "▶"}</span>
              <span className="flex-1 truncate font-medium">{project.name}</span>
              <span className="text-[9px] text-gray-600">{project.machineId}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`Delete project "${project.name}"?`)) deleteProject(project.id);
                }}
                className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100"
              >
                ×
              </button>
            </div>

            {/* Files */}
            {activeProjectId === project.id && (
              <div className="pl-4">
                {project.files.map((file) => (
                  <div
                    key={file.name}
                    onClick={() => handleOpenFile(file.name)}
                    className={`flex items-center gap-1 px-2 py-0.5 cursor-pointer group ${
                      activeFileName === file.name ? "bg-blue-900/30 text-blue-200" : "text-gray-400 hover:bg-[#2a2a4a]/50"
                    }`}
                  >
                    <span className="text-gray-600 text-[10px]">📄</span>
                    <span className="flex-1 truncate">{file.name}</span>
                    {file.name === project.mainFile && (
                      <span className="text-[8px] text-gray-600">main</span>
                    )}
                    {file.name !== project.mainFile && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteFile(project.id, file.name);
                        }}
                        className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={handleAddFile}
                  className="w-full text-left px-2 py-0.5 text-gray-600 hover:text-gray-400 text-[10px]"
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
