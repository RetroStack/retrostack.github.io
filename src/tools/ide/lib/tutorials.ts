/**
 * The tutorials the Tutorials panel walks through, step by step.
 *
 * A tutorial's code is written for a processor, on a machine: its addresses
 * and its lamps or digits are that machine's. It is loaded only where the
 * processor in use runs it. The three that count and light lamps end on the
 * program their machine ships as its example, and a test holds them to it.
 *
 * @module tools/ide/lib/tutorials
 */

import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";

export interface TutorialStep {
  title: string;
  text: string;
  code?: string;
}

export interface Tutorial {
  id: string;
  title: string;
  /** The processor its code is written for, as the registry names it. */
  cpu: string;
  /** The machine it is written on: its addresses are that machine's. */
  machine: string;
  /** That machine's name, as the list shows it. */
  machineName: string;
  steps: TutorialStep[];
}

/** The processors that run another's code as it stands: an 8085 is an 8080 with two more instructions, a 6510 a 6502 with a port. */
const RUNS_CODE_OF: Record<string, string[]> = { i8085: ["i8080"], m6510: ["m6502"] };

/** Whether a tutorial's code assembles and runs on the processor in use. */
export function tutorialFits(tutorial: Tutorial, cpu: string): boolean {
  return tutorial.cpu === cpu || (RUNS_CODE_OF[cpu]?.includes(tutorial.cpu) ?? false);
}

/** The processor's name, as its maker gave it. */
export function cpuName(cpu: string): string {
  registerAllCpus();
  return hasCpu(cpu) ? getCpu(cpu).name : cpu.toUpperCase();
}

/** The processor a tutorial is written for, by name. */
export const tutorialCpuName = (tutorial: Tutorial): string => cpuName(tutorial.cpu);

/** What is said where a tutorial's code is not loaded: the processor in use does not run it. */
export const tutorialNeeds = (tutorial: Tutorial): string =>
  `This tutorial is written for the ${tutorialCpuName(tutorial)}. Switch to a machine that has one to load its code.`;

export const TUTORIALS: Tutorial[] = [
  {
    id: "hello-z80",
    title: "Hello World (Z80)",
    cpu: "z80",
    machine: "trs80-model1",
    machineName: "TRS-80 Model 1",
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
    machine: "trs80-model1",
    machineName: "TRS-80 Model 1",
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
  {
    id: "lamps-8080",
    title: "Lamps on the Front Panel (8080)",
    cpu: "i8080",
    machine: "altair8800",
    machineName: "Altair 8800",
    steps: [
      {
        title: "One Pattern on the Lamps",
        text: "An Altair has no screen: what a program has to show, it shows on the front panel's lamps. The panel holds on its data lamps whatever was last put out at port 0FFH.\n\nThis program loads a pattern into the accumulator, puts it out, and stops. 55H is 01010101 in binary: every other lamp.",
        code: "; Altair 8800 — one pattern on the data lamps\n\n    ORG 0000H\n\nSTART:\n    MVI A,55H         ; every other lamp\n    OUT 0FFH          ; the panel's data lamps show it\n    HLT               ; stop\n",
      },
      {
        title: "Assemble & Run",
        text: "Click 'Build & Run' (or press Ctrl+Shift+B). The data lamps light in the pattern, and the machine halts.\n\nTry 0AAH for the other four lamps, or 0FH for the right-hand half. A hex number that starts with a letter takes a 0 before it, so the assembler does not read it as a name.",
      },
      {
        title: "A Light That Moves",
        text: "RLC rotates the accumulator one place left, and the bit that falls off the top comes back in at the bottom. Put out, rotated and put out again, one lit lamp runs along the row.\n\nThe machine is far too fast to watch, so between steps the program counts DE down from 6000H: about a third of a second.",
        code: "; Altair 8800 — Rotating LED Pattern\n; Put a rotating bit out at port 0FFH. The panel holds what a program\n; last put out there on its data lamps.\n\n    ORG 0000H\n\nSTART:\n    MVI B,01H         ; start with bit 0\nLOOP:\n    MOV A,B\n    OUT 0FFH          ; output to LEDs\n    RLC               ; rotate left\n    MOV B,A\n    LXI D,6000H       ; delay counter: about a third of a second\nDELAY:\n    DCX D\n    MOV A,D\n    ORA E\n    JNZ DELAY\n    JMP LOOP          ; repeat forever\n",
      },
      {
        title: "Watching It Work",
        text: "Pause the machine and press F11 to step one instruction at a time. In the CPU State panel, B holds the pattern between steps, and A takes it for the OUT and the rotate.\n\nInside DELAY, D and E count down together. MOV A,D and ORA E leave zero in A only when both are zero, which is how an 8080 tests a 16-bit register pair: DCX sets no flags of its own.",
      },
    ],
  },
  {
    id: "count-6502",
    title: "Counting on the Display (6502)",
    cpu: "m6502",
    machine: "kim1",
    machineName: "KIM-1",
    steps: [
      {
        title: "Lighting One Digit",
        text: "A KIM-1 shows six digits, and all six hang off one chip: the RIOT at $1740. Port A drives the seven segments of whichever digit port B selects.\n\nThis program makes both ports outputs, selects the rightmost digit, and lights the segments of a 2. Each bit of what is stored at $1740 is one segment: $5B is segments a, b, d, e and g.",
        code: "; KIM-1 — one digit on the display\n\n    .ORG $0200\n\nSTART:\n    LDA #$7F\n    STA $1741         ; port A: seven segments out\n    LDA #$1E\n    STA $1743         ; port B: the digit number out\n    LDA #$12\n    STA $1742         ; digit 9, the rightmost\n    LDA #$5B          ; the segments of a 2\n    STA $1740         ; light them\nDONE:\n    JMP DONE          ; and stay\n",
      },
      {
        title: "Assemble & Run",
        text: "Click 'Build & Run' (or press Ctrl+Shift+B). The rightmost digit shows a 2.\n\nTry $06 for a 1, $4F for a 3 or $7F for an 8. A 6502 has no instruction that stops it, so the program ends by jumping to itself.",
      },
      {
        title: "A Table and an Index",
        text: "To count, the program needs the segments of every digit from 0 to F. They go in a table after the code, and X picks one out: LDA DIGITS,X loads the byte X places into the table.\n\nINX moves on to the next, and AND #$0F brings 16 back round to 0. DELAY is a subroutine, called with JSR and left with RTS, that counts Y down from $FF so the digits can be read.",
        code: "; KIM-1 — Count on the display\n; The six digits hang off the RIOT at $1740: port A drives the\n; segments of the digit that port B selects.\n\n    .ORG $0200\n\nSTART:\n    LDA #$7F\n    STA $1741         ; port A: seven segments out\n    LDA #$1E\n    STA $1743         ; port B: the digit number out\n    LDA #$12\n    STA $1742         ; digit 9, the rightmost\n    LDX #$00          ; start at 0\nLOOP:\n    LDA DIGITS,X      ; the segments of this number\n    STA $1740         ; light them\n    JSR DELAY\n    INX\n    TXA\n    AND #$0F          ; 0 to F, then round again\n    TAX\n    JMP LOOP\n\nDELAY:\n    LDY #$FF\nDLP:\n    DEY\n    BNE DLP\n    RTS\n\nDIGITS:\n    .BYTE $3F,$06,$5B,$4F,$66,$6D,$7D,$07\n    .BYTE $7F,$6F,$77,$7C,$39,$5E,$79,$71\n",
      },
      {
        title: "Watching It Work",
        text: "Pause the machine and press F11 to step. Watch X climb in the CPU State panel, and A take each digit's segments from the table.\n\nF10 steps over the JSR, running the whole delay at once. The Memory panel at $0200 shows the program, with the table of segments after it.",
      },
    ],
  },
  {
    id: "count-6800",
    title: "Counting on the Display (6800)",
    cpu: "m6800",
    machine: "et3400",
    machineName: "Heathkit ET-3400",
    steps: [
      {
        title: "Lighting One Digit",
        text: "On the ET-3400 every segment of every digit is a latch with an address of its own. The rightmost digit's seven are at $C110 to $C116, and bit 0 of what is stored at one lights its segment.\n\nThis program stores a 1 in all seven, with X stepping from one latch to the next, and the digit shows an 8.",
        code: "; Heathkit ET-3400 — one digit on the display\n\n        ORG $0000\n\nSTART   LDAA #1         ; bit 0 lights a segment\n        LDX #$C110      ; the rightmost digit's first latch\nSEGS    STAA 0,X\n        INX\n        CPX #$C117      ; one past the last\n        BNE SEGS\nDONE    BRA DONE        ; and stay\n",
      },
      {
        title: "Assemble & Run",
        text: "Click 'Build & Run' (or press Ctrl+Shift+B). The rightmost digit lights every segment.\n\nSTAA 0,X stores A at the address in X, and CPX compares X with a number: the loop runs until X has passed the last latch. A label here starts in the first column, with no colon after it.",
      },
      {
        title: "A Digit from a Table",
        text: "To show a number, the program needs to know which segments make it. The table at DIGITS holds a byte for each digit from 0 to F, one bit a segment.\n\nThe program shifts that byte right once for each latch, so each segment gets its own bit in bit 0. B holds the count. The 6800 cannot index with B, so the program adds B to the table's address and keeps the sum at PTR for X to load.",
        code: "; Heathkit ET-3400 — Count on the display\n; Every segment of every digit is a latch with an address of its own.\n; The rightmost digit's are at $C110-$C116: g, f, e, d, c, b and a.\n; Bit 0 of what is stored there lights the segment.\n\n        ORG $0000\n\nSTART   CLRB            ; the count, 0 to F\nLOOP    LDAA #DIGITS    ; the table's address, plus the count\n        ABA\n        STAA PTR+1\n        LDX PTR         ; X points at this number's segments\n        LDAA 0,X\n        LDX #$C110      ; the rightmost digit's first latch\nSEGS    STAA 0,X        ; bit 0 lights or darkens this segment\n        LSRA            ; the next segment's bit\n        INX\n        CPX #$C117\n        BNE SEGS\n        BSR DELAY       ; wait\n        INCB            ; increment\n        ANDB #$0F       ; 0 to F, then round again\n        BRA LOOP        ; repeat\n\nDELAY   LDX #$00FF      ; delay count\nDLP     DEX\n        BNE DLP\n        RTS\n\nPTR     FDB 0           ; LOOP puts the address of the segments here\n\nDIGITS  FCB $7E,$30,$6D,$79,$33,$5B,$5F,$70\n        FCB $7F,$7B,$77,$1F,$4E,$3D,$4F,$47\n",
      },
      {
        title: "Watching It Work",
        text: "Pause the machine and press F11 to step. In the CPU State panel, B is the number on the display, and A loses a bit to the right at each LSRA.\n\nF10 steps over the BSR, running the whole delay at once. The Memory panel at $0000 shows the program, then PTR, then the table.",
      },
    ],
  },
];
