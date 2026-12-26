"use client";

import { useState } from "react";
import { openTutorialStep } from "@/tools/ide/lib/programs";
import { TUTORIALS, tutorialCpuName, tutorialFits, tutorialNeeds } from "@/tools/ide/lib/tutorials";
import { useEditorStore } from "@/tools/ide/store/editor-store";

export default function TutorialPanel() {
  const [selectedTutorial, setSelectedTutorial] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  // A tutorial's code is written for a processor. On another it does not assemble.
  const cpu = useEditorStore((s) => s.cpu);

  const tutorial = TUTORIALS.find((t) => t.id === selectedTutorial);
  const step = tutorial?.steps[currentStep];
  const fits = tutorial ? tutorialFits(tutorial, cpu) : true;
  // The ones this machine can load come first; the rest can still be read.
  const listed = [...TUTORIALS.filter((t) => tutorialFits(t, cpu)), ...TUTORIALS.filter((t) => !tutorialFits(t, cpu))];

  if (!tutorial) {
    return (
      <div className="h-full flex flex-col bg-retro-navy/50 overflow-hidden">
        <div className="px-3 py-2 border-b border-retro-grid/50 text-xs text-text-muted font-medium">
          Tutorials
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {listed.map((t) => (
            <button
              key={t.id}
              onClick={() => { setSelectedTutorial(t.id); setCurrentStep(0); }}
              className="w-full text-left p-3 rounded border border-retro-grid/50 bg-retro-dark hover:bg-retro-grid/30 transition-colors"
            >
              <div className="text-sm text-text-primary font-medium">{t.title}</div>
              <div className="text-[10px] text-text-muted mt-1">
                {t.steps.length} steps — {tutorialCpuName(t)} — {t.machineName}
              </div>
              {!tutorialFits(t, cpu) && <div className="text-[10px] text-retro-amber-text mt-1">Needs a {tutorialCpuName(t)}</div>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-retro-navy/50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-retro-grid/50 shrink-0">
        <button
          onClick={() => setSelectedTutorial(null)}
          className="text-text-muted hover:text-text-secondary text-xs"
        >
          &larr; Back
        </button>
        <span className="text-xs text-text-secondary font-medium flex-1">{tutorial.title}</span>
        <span className="text-[10px] text-text-muted">
          {currentStep + 1}/{tutorial.steps.length}
        </span>
      </div>

      {/* Step content */}
      <div className="flex-1 overflow-y-auto p-3">
        {step && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-text-primary">{step.title}</h3>
            <div className="text-xs text-text-muted whitespace-pre-line leading-relaxed">
              {step.text}
            </div>
            {step.code && (
              <div>
                <pre className="text-[10px] font-mono text-status-ok bg-retro-dark p-3 rounded border border-retro-grid/50 overflow-x-auto">
                  {step.code}
                </pre>
                <button
                  onClick={() => openTutorialStep(step.code!)}
                  disabled={!fits}
                  title={fits ? undefined : tutorialNeeds(tutorial)}
                  className="mt-1 px-2 py-0.5 text-[10px] bg-retro-cyan/30 text-white rounded hover:bg-retro-cyan/20 disabled:opacity-40 disabled:hover:bg-retro-cyan/30"
                >
                  Load into Editor
                </button>
                {/* Said where it is read, too: a disabled button's tooltip is not seen on a touch screen. */}
                {!fits && <p className="mt-1 text-[10px] text-retro-amber-text">{tutorialNeeds(tutorial)}</p>}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-2 px-3 py-2 border-t border-retro-grid/50 shrink-0">
        <button
          onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
          disabled={currentStep === 0}
          className="px-2 py-0.5 text-xs bg-retro-grid/30 text-text-secondary rounded disabled:opacity-30"
        >
          Previous
        </button>
        <div className="flex-1" />
        <button
          onClick={() => setCurrentStep(Math.min(tutorial.steps.length - 1, currentStep + 1))}
          disabled={currentStep >= tutorial.steps.length - 1}
          className="px-2 py-0.5 text-xs bg-retro-cyan/30 text-white rounded disabled:opacity-30"
        >
          Next
        </button>
      </div>
    </div>
  );
}
