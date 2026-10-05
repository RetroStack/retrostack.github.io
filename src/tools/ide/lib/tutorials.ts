/**
 * The tutorials the Tutorials panel walks through, step by step.
 *
 * @module tools/ide/lib/tutorials
 */

export interface TutorialStep {
  title: string;
  text: string;
  code?: string;
}

export interface Tutorial {
  id: string;
  title: string;
  cpu: string;
  steps: TutorialStep[];
}

export const TUTORIALS: Tutorial[] = [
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
