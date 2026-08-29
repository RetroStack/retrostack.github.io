"use client";

import { useState } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";

interface TutorialStep {
  title: string;
  text: string;
  code?: string;
}

interface Tutorial {
  id: string;
  title: string;
  cpu: string;
  steps: TutorialStep[];
}

const TUTORIALS: Tutorial[] = [
  {
    id: "hello-z80",
    title: "Hello World (Z80)",
    cpu: "z80",
    steps: [
      {
        title: "Your First Program",
        text: "Let's write a simple Z80 program that stores values in memory. First, we set the origin address where our program will be loaded.",
        code: "        .ORG    0x4000\n\nSTART:  LD      A, 0x42       ; Load 'B' into A\n        LD      (0x3C00), A   ; Store to video RAM\n        HALT                  ; Stop\n",
      },
      {
        title: "Assemble & Run",
        text: "Click 'Build & Run' (or press Ctrl+Shift+B) to assemble your program and start the emulator. You should see the letter 'B' appear on screen.\n\nTry changing 0x42 to other values (0x41='A', 0x43='C', etc.) and reassembling.",
      },
      {
        title: "Using the Debugger",
        text: "Press F11 to step through one instruction at a time. Watch the CPU State panel — you'll see register A change to 0x42 after the LD instruction.\n\nThe Disassembly panel shows the raw bytes and addresses of your compiled code.",
      },
      {
        title: "Adding a Loop",
        text: "Let's make it more interesting with a loop that fills the screen:",
        code: "        .ORG    0x4000\n\nSTART:  LD      HL, 0x3C00    ; Video RAM start\n        LD      B, 64         ; 64 characters\n        LD      A, 0x2A       ; '*' character\n\nLOOP:   LD      (HL), A       ; Write to screen\n        INC     HL            ; Next position\n        DJNZ    LOOP          ; Repeat B times\n        HALT\n",
      },
    ],
  },
  {
    id: "memory-z80",
    title: "Memory Operations (Z80)",
    cpu: "z80",
    steps: [
      {
        title: "Direct vs Indirect Addressing",
        text: "Z80 has several ways to access memory:\n\n• Direct: LD A, (0x4000) — reads from a fixed address\n• Indirect: LD A, (HL) — reads from the address in HL\n• Indexed: LD A, (IX+5) — reads from IX plus offset",
        code: "        .ORG    0x4000\n\n        LD      A, (DATA)     ; Direct: load from DATA label\n        LD      HL, DATA      ; Point HL to DATA\n        LD      B, (HL)       ; Indirect: load via HL\n        HALT\n\nDATA:   .DB     0x42\n",
      },
      {
        title: "Stack Operations",
        text: "The stack grows downward from SP. PUSH saves a register pair, POP restores it. CALL pushes the return address, RET pops and jumps to it.",
        code: "        .ORG    0x4000\n\n        LD      SP, 0x8000    ; Stack at top of RAM\n        LD      BC, 0x1234    ; Some value\n        PUSH    BC            ; Save BC on stack\n        LD      BC, 0x0000    ; Clear BC\n        POP     BC            ; Restore BC (now 0x1234 again)\n        HALT\n",
      },
    ],
  },
];

export default function TutorialPanel() {
  const [selectedTutorial, setSelectedTutorial] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const replaceSource = useEditorStore((s) => s.replaceSource);

  const tutorial = TUTORIALS.find((t) => t.id === selectedTutorial);
  const step = tutorial?.steps[currentStep];

  if (!tutorial) {
    return (
      <div className="h-full flex flex-col bg-retro-navy/50 overflow-hidden">
        <div className="px-3 py-2 border-b border-retro-grid/50 text-xs text-text-muted font-medium">
          Tutorials
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {TUTORIALS.map((t) => (
            <button
              key={t.id}
              onClick={() => { setSelectedTutorial(t.id); setCurrentStep(0); }}
              className="w-full text-left p-3 rounded border border-retro-grid/50 bg-retro-dark hover:bg-retro-grid/30 transition-colors"
            >
              <div className="text-sm text-text-primary font-medium">{t.title}</div>
              <div className="text-[10px] text-text-muted mt-1">{t.steps.length} steps — {t.cpu.toUpperCase()}</div>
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
                  onClick={() => replaceSource(step.code!)}
                  className="mt-1 px-2 py-0.5 text-[10px] bg-retro-cyan/30 text-white rounded hover:bg-retro-cyan/20"
                >
                  Load into Editor
                </button>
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
