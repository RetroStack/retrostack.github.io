# Retro Assembly IDE

A browser-based multi-CPU assembly development environment for classic 8-bit computers. Write, assemble, emulate, and debug programs for the Z80, Intel 8080/8085, MOS 6502/6510, and Motorola 6800 — all from a single IDE with no installation required.

Built with Next.js, React, Monaco Editor, and Web Workers.

---

## Table of Contents

- [Supported CPUs](#supported-cpus)
- [Emulated Machines](#emulated-machines)
- [Code Editor](#code-editor)
- [Assembler](#assembler)
- [BASIC Support](#basic-support)
- [Disassembler](#disassembler)
- [Syntax Converter](#syntax-converter)
- [Emulator](#emulator)
- [Debugger](#debugger)
- [Display Systems](#display-systems)
- [Peripherals](#peripherals)
- [Cassette Tape Support](#cassette-tape-support)
- [Floppy Disk Support](#floppy-disk-support)
- [Keyboard & Input](#keyboard--input)
- [Layout & UI](#layout--ui)
- [Sharing & Export](#sharing--export)
- [Getting Started](#getting-started)

---

## Supported CPUs

Six CPU architectures are fully supported, each with its own assembler, disassembler, emulator, and instruction documentation.

| CPU | Description |
|-----|-------------|
| **Zilog Z80** | The most popular 8-bit CPU, used in the TRS-80, ZX Spectrum, MSX, and many others. Extends the 8080 with index registers (IX/IY), block instructions, and bit manipulation. Supports multiple syntax variants including Zilog, EDTASM, TDL, SJASM, and TASM. |
| **Intel 8080** | The predecessor to the Z80, used in the Altair 8800 and IMSAI 8080. Uses Intel-standard mnemonics with H-suffix hexadecimal notation. |
| **Intel 8085** | An enhanced 8080 with on-chip clock generation and serial I/O (RIM/SIM instructions). Used in the SDK-85 and various single-board computers. Its four extra interrupt inputs are read from the chips a machine wires to them: a component's config names `rst55`, `rst65`, `rst75` or `trap`, and the CPU takes RST 5.5 and 6.5 as levels, RST 7.5 as a remembered rising edge and TRAP as an edge no mask holds off. |
| **MOS 6502** | The CPU behind the Apple I, Commodore 64, and NES. A minimalist design with a single accumulator, two index registers, and 256-byte zero page for fast access. Supports Standard, CA65 (cc65), DASM, and Merlin syntax variants. |
| **MOS 6510** | The Commodore 64 variant of the 6502, adding a built-in I/O port at addresses $00-$01 for memory bank switching between RAM, ROM, and I/O. Uses the same instruction set and syntax as the 6502. |
| **Motorola 6800** | A dual-accumulator CPU (ACCA/ACCB) used in the SWTPC 6800 and Heathkit trainers. Supports Motorola and Motorola AS syntax variants. |

---

## Emulated Machines

Fifteen complete machine configurations are provided, each defining the CPU, memory layout, I/O devices, keyboard mapping, display type, ROM images, and example programs.

### Z80 Systems

| Machine | Description |
|---------|-------------|
| **TRS-80 Model 1** | Tandy/Radio Shack TRS-80 with Z80 at 1.78 MHz, 48 KB RAM, Level II BASIC ROM, 64x16 video RAM display, and cassette I/O. The definitive Z80 home computer. |
| **TRS-80 Model 1 Level I** | A stripped-down TRS-80 running the simpler Level I BASIC ROM with more limited features but smaller ROM footprint. |
| **TRS-80 Model 1 + Expansion Interface** | TRS-80 with the Expansion Interface card, adding floppy disk controller, printer port, and additional I/O capabilities. Its cassette select puts the cassette port on a second deck (bit 0 of port E0 in this emulation; the Cassette Deck panel shows the one deck). |
| **TRS-80 Model 1 + EI + Double Density** | TRS-80 with Expansion Interface and upgraded WD1793 double-density disk controller for higher-capacity floppy disk support. |
| **TRS-80 Model 1 Diagnostics** | A diagnostic/test configuration for TRS-80 hardware verification, using a test ROM instead of BASIC. |

### Intel 8080 Systems

| Machine | Description |
|---------|-------------|
| **Altair 8800** | The machine that started the personal computer revolution. An 8080-based system operated entirely through front panel toggle switches and LED indicators. Programs are entered in binary via address/data switches. |
| **IMSAI 8080** | A more polished 8080 front-panel computer with a distinctive blue-and-red panel design. Functionally similar to the Altair but with improved S-100 bus implementation. |

### Intel 8085 Systems

| Machine | Description |
|---------|-------------|
| **Intel SDK-85** | Intel's official 8085 System Design Kit. A single-board trainer computer with six-digit seven-segment LED display and hex keypad for entering and running machine code programs. A key raises RST 5.5 (the 8279's interrupt request), and the 8155's timer raises TRAP as its count ends, as on the board. |
| **SBC-85** | A generic 8085 single-board computer with a serial terminal interface, used for learning 8085 assembly with a more modern terminal-style interaction. |
| **Microprofessor MPF-1** | A popular Z80-based educational trainer with six-digit seven-segment display, membrane keypad and a speaker, widely used in electronics education. The speaker is heard: it follows bit 7 of the 8255's port C, which is how the monitor makes its beeps, and a program makes a tone by toggling that bit. |
| **Heathkit ET-3400** | A Heathkit educational trainer for learning microprocessor fundamentals, featuring a six-digit seven-segment display and hex keypad. |

### 6502 Systems

| Machine | Description |
|---------|-------------|
| **Apple I** | Steve Wozniak's first computer. A minimalist 6502 system with 4 KB RAM, the Woz Monitor ROM, PIA-based keyboard input, and a 40x24 terminal display. Includes Apple Cassette Interface (ACI) for tape storage. |
| **Commodore 64** | The best-selling home computer of all time. Features a 6510 CPU, 64 KB RAM, VIC-II graphics chip, SID sound chip, dual CIA I/O chips, and BASIC v2 ROM. The SID is a simplified one, and it sounds: three voices with the chip's four waveforms and its envelopes, at the master volume. It has no filter, ring modulation or hard sync. |

### 6800 Systems

| Machine | Description |
|---------|-------------|
| **KIM-1** | MOS Technology's single-board computer with a 6502 CPU (despite being in the 6800 section, uses 6800-family peripheral chips), six-digit LED display, hex keypad, and cassette I/O. A pioneering affordable computer kit. |
| **SWTPC 6800** | Southwest Technical Products 6800 system with a serial terminal interface, used for 6800 assembly development with full-screen terminal I/O. |

---

## Code Editor

The IDE provides a professional code editing experience powered by Monaco Editor (the same engine as VS Code).

- **Syntax highlighting** — CPU-specific keyword coloring for all supported assembly languages and BASIC dialects. Mnemonics, registers, directives, labels, numbers, and comments are each distinctly colored for readability.
- **Inline error markers** — Assembly errors and warnings appear as underlined squiggles directly in the editor with messages in the gutter, so you can see exactly which line and column has a problem.
- **Breakpoint gutter** — Click in the editor gutter to set and remove breakpoints. Active breakpoints appear as red dots, letting you control where the debugger pauses execution.
- **Instruction documentation** — Hover over any mnemonic or register to see a tooltip with the instruction's description, affected flags, cycle count, and byte size. Available for all supported CPUs; a test holds the 6800, the 8080 and the 8085 to a doc for every instruction they have.
- **BASIC mode** — Toggle between assembly and BASIC editing modes. BASIC mode provides its own syntax highlighting, keyword completion, and documentation tooltips for the active BASIC dialect.
- **Font size control** — Adjustable editor font size (10-20 pt) to suit your display and preference.
- **Auto-assemble** — Optionally reassemble your code automatically each time you stop typing, giving instant feedback as you write.
- **Example programs** — Each machine comes with built-in example programs (both assembly and BASIC) that you can load with one click to learn the system or use as starting templates.

---

## Assembler

A full-featured multi-pass assembler that compiles source code to machine code for any supported CPU.

### Syntax Variants

Each CPU supports multiple commonly used assembler syntax conventions. The assembler auto-detects the syntax or lets you choose explicitly:

- **Z80:** Zilog (standard), Modern (bracket notation), EDTASM (Radio Shack), TDL, SJASM, TASM
- **8080/8085:** Intel standard (H-suffix hexadecimal)
- **6502/6510:** Standard ($-prefix hex), CA65 (cc65 toolchain), DASM, Merlin
- **6800:** Motorola standard, Motorola AS

The Z80 assembler writes the undocumented instructions the emulated Z80 runs and the disassembler prints, so a disassembly assembles again: the halves of IX and IY as registers (`IXH`, `IXL`, `IYH`, `IYL`, in `LD`, `INC`, `DEC` and the eight operations on A), `IN (C)` (also `IN F,(C)`), `OUT (C),0` and `SLL`. Those four names are registers, as `H` and `L` are: a label given one of them is not what an operand of that name means.

### Directives

Standard assembler directives for controlling code generation:

| Directive | Purpose |
|-----------|---------|
| `ORG` | Set the origin address — tells the assembler where in memory the following code will be placed. |
| `EQU` | Define a named constant — assigns a value to a symbol that can be used throughout the source. |
| `SET` (8080, 8085) · `DEFL` (Z80) | Give a name a value that may be given again further down: each line uses the value the name has by then. On a Z80, `SET` is the bit instruction, so each spelling is its own syntaxes' only. |
| `DB` / `DEFB` / `BYTE` | Define byte data — embeds literal byte values or strings in the output binary. |
| `DW` / `DEFW` / `WORD` | Define word data — embeds 16-bit values (stored in the CPU's native byte order). |
| `DS` / `DEFS` / `FILL` | Reserve space — advances the address counter, optionally filling with a specified byte value. |
| `DEFM` | Define message — embeds a string of characters as raw bytes. |
| `ALIGN` | Align to boundary — pads the output to the next address that is a multiple of the given value. |
| `SECTION` | Go on in a named section. Each section has its own place in the program: an `ORG` inside one is its origin, and naming it again goes on where it left off. |
| `GLOBAL` / `EXTERN` | Accepted, and change nothing: there is one assembly and no linker, so every name is already every file's. |
| `END` | End of source — stops assembly. Any code after this directive is ignored. |

### Preprocessor

- **Macros** — Define reusable code blocks with `MACRO` / `ENDM`. Macros expand inline at each call site, supporting parameterized code generation. A macro may call another, up to 16 deep; one that calls itself, directly or through another, is refused by name. A `MACRO` with no `ENDM` is an error at the line that opens it. Every line a call reads from a macro's body counts toward the limits on what macros may write out (200,000 lines, 4,000,000 characters), and the first hundred wrong calls are listed.
- **Conditional assembly** — Use `IF`, `IFDEF`, `IFNDEF`, `ELSE`, `ENDIF` to include or exclude code sections based on symbol definitions or expressions.
- Each of these directives may be written with a leading dot (`.MACRO`, `.ENDM`, `.IF`, `.ELSE`, `.ENDIF`, …), as `.INCLUDE` may.
- **File inclusion** — `INCLUDE "name.asm"` pulls in another file of the project the open file belongs to, enabling multi-file project organization. Outside a project there is nothing for it to read, and the build says so.

### Expression Evaluation

The assembler evaluates arithmetic expressions in operands and directives, supporting `+`, `-`, `*`, `/`, parentheses, and symbol references. Forward references are resolved in a second pass. In the 6502 syntaxes a `<` or `>` before a value takes its low or high byte (`LDA #<MSG`, `LDX #>MSG`); it binds as a minus sign does, so the byte of a sum takes brackets: `#<(MSG+1)`.

### Number Formats

Multiple numeric literal formats are recognized automatically:

- Hexadecimal: `$FF`, `0xFF`, `FFh`, `0FFh`
- Binary: `%10101010`, `0b10101010`, `10101010b`
- Decimal: `255`

### Output

Assembly produces a binary image, a symbol table, an assembly listing (showing addresses and bytes alongside source lines), and a source map for debugger integration.

---

## BASIC Support

Write and run BASIC programs on supported machines, with the BASIC source tokenized and loaded into the emulated system's memory exactly as the original hardware would expect.

### Supported Dialects

| Dialect | Machine | Description |
|---------|---------|-------------|
| **Level I BASIC** | TRS-80 Model 1 L1 | An early, compact BASIC with limited string handling and no arrays. Good for simple programs. |
| **Level II BASIC** | TRS-80 Model 1 | A full-featured BASIC with string functions, multi-dimensional arrays, graphics with `SET`/`RESET`, and file I/O. |
| **BASIC v2** | Commodore 64 | Commodore's built-in BASIC with PEEK/POKE for hardware access, SID sound commands, and sprite control. |

### Features

- **Tokenizer** — Converts BASIC source text into the tokenized format the target machine's ROM interpreter expects, handling keyword encoding, line number parsing, and string escaping.
- **BASIC compiler** — Compiles the tokenized program and places it in the correct memory location for the target machine, setting up system pointers so the ROM interpreter can run it.
- **Variable inspector** — During emulation, reads the BASIC interpreter's variable storage area to display current variable names and values in a dedicated panel.
- **BASIC debug panel** — Shows the BASIC source listing with the currently executing line highlighted. Click lines to set BASIC-level breakpoints that pause when that line number executes.
- **BASIC output panel** — Displays PRINT output and program interaction in a dedicated output view.

---

## Disassembler

A standalone tool (at `/tools/disassembler`) and an integrated debugger panel for converting binary machine code back into readable assembly source.

- **Multi-CPU support** — Disassembles binaries for all six supported CPU architectures. Select the target CPU and the disassembler uses the correct instruction decoding tables.
- **Syntax-aware export** — Numbers and indirect operands are written the way the chosen syntax variant writes them (`0C000h`, `$C000` or `0xC000`; `(HL)` or `[HL]`), so the source assembles in that variant. The mnemonics are the CPU's own: Z80 code is listed in Zilog's mnemonics whichever variant is chosen, and the Assembly Converter is what turns a listing into Intel's.
- **Labels** — With Labels on, the places within the listing that it jumps, calls and branches to are named (`L` and the address) in the listing and the export, and the instructions that go there name them. The exported source then still builds with its ORG moved. An address outside the listing, or inside an instruction, stays a number.
- **File format support** — Load `.bin`, `.rom` and other raw binary files, and give the base address they load at. A file that says where it loads is read as what it is, and listed from there: Intel HEX and Motorola S-records (known by what they hold), a Commodore `.prg` (its first two bytes are the address), a CP/M `.com` (0100) and a TRS-80 `.cmd` (its load blocks where they go, and the address it starts at). The status bar says which it was; the address stays yours to change. A damaged file is refused with the reason.
- **Detailed output** — Each disassembled line shows the address, raw hex bytes, mnemonic, operands, and cycle count.
- **Long listings** — Only the rows on the screen are drawn, and the rest as the listing is scrolled to them, so a 32 KB ROM opens as quickly as a short routine. The export is always of every instruction.
- **Integrated panel** — In the debugger, the disassembly panel shows a live view of memory around the current program counter, updating as the CPU executes.

---

## Syntax Converter

A dedicated tool (at `/tools/assembly-converter`) for translating assembly source code between different syntax conventions without changing the program logic.

- **Cross-syntax translation** — Convert between any supported syntax variants for a given CPU. For example, convert Z80 code from Zilog syntax (`LD A,B`) to Intel 8080 syntax (`MOV A,B`) or EDTASM syntax.
- **Mnemonic mapping** — Automatically translates mnemonics, register names, addressing mode notation, and numeric literal formats between conventions. A Z80 instruction the 8080 has no like of (`DJNZ`, `LDIR`, the bit instructions) is left as a comment with an error; a relative jump is not one of them, and becomes `JMP` or the conditional jump for its condition.
- **Auto-detection** — The converter can detect the source CPU and syntax variant from the code, with confidence scoring to handle ambiguous cases.
- **Comment and label preservation** — Labels, comments, and program structure are preserved during conversion; only the syntax changes.
- **Bidirectional** — Convert in any direction between supported variants. Useful for reading code written in an unfamiliar syntax or adapting published code to your preferred assembler.
- **Files in and out** — Open reads a source file from your own disk into the source pane and detects its syntax, as a paste does; line endings of any kind are read, and a file that is not text is refused with the reason. Download saves the converted output as `converted-<syntax>.asm`.

---

## Emulator

The emulator runs machine code on a cycle-accurate virtual CPU inside a Web Worker, keeping the browser UI responsive even during full-speed execution.

- **Web Worker execution** — The CPU emulation loop runs in a background thread, preventing the UI from freezing during execution. Display updates, debug state, and I/O are synchronized via message passing.
- **Run, pause, and step** — Full execution control: run continuously, pause at any time, or single-step through instructions one at a time. Step into, step over, and step out are supported for subroutine navigation.
- **Speed control** — Run at the original hardware clock speed (e.g., 1.78 MHz for TRS-80) for authentic timing, or toggle turbo/full-speed mode to run as fast as the host CPU allows.
- **Clock speed display** — The status bar shows the effective clock speed, so you can see how fast the emulated CPU is actually running.
- **Cycle counter** — Tracks total CPU cycles executed since reset, useful for performance measurement and timing analysis.
- **Power and reset** — Power toggle and reset button simulate turning the machine on/off and pressing the reset button, reinitializing the CPU and reloading ROMs.
- **Saved states** — Tools → Save State keeps the machine as it stands (the processor, and every memory-holding component's bytes) under a name, and Load State puts it back. Each machine has its own slots. A state is kept in the browser as it is saved, so it is there on the next visit; twenty are kept, and the oldest is let go to make room, which is said. Delete State takes one away for good, after asking.
- **Program loading** — Assembled binaries are loaded into emulated memory at the configured load address, with the program counter set to where the program begins. Each machine names its own load address, and may say how much room it has for a program there (the Apple I's RAM from 0300H, the Commodore 64's 4K at C000H): a program that begins in that room and runs past it is not loaded, and the build says how far it runs and how far the room goes.
- **ROM management** — Machine ROMs (BASIC interpreters, monitor programs, character generators) are loaded from files or built-in base64-encoded data. Missing ROMs are detected and reported. Custom ROMs can be uploaded via the ROM upload dialog. An image of any file name is taken. One that is not the size of the ROM it goes into is loaded all the same and said: when it is uploaded, and each time the machine loads it, with both sizes, since a wrong variant is the usual reason a machine does not boot.

---

## Debugger

A comprehensive debugging suite with dedicated panels for inspecting every aspect of the CPU and system state.

### Register Panel

Displays all CPU registers in real time with color-coded grouping. Values update after each step or when paused. Registers can be edited inline by clicking on their values — type a new hex value and press Enter to modify the CPU state. Previous register values are shown alongside current values so you can see what changed.

### Disassembly Panel

Shows a scrolling view of disassembled memory around the current program counter. The current instruction is highlighted and the view auto-scrolls to follow execution. Click any address to toggle a breakpoint. Jump and branch targets are detected and displayed. A "go to address" input lets you navigate to any memory location.

### Memory Panel

A hex dump view of system memory with configurable window size and base address. Features an inspector row that shows the selected byte in multiple formats (unsigned, signed, character, 16-bit word). Named memory regions (ROM, RAM, Video RAM, Stack, etc.) are labeled for easy navigation. Supports direct byte editing via a modal dialog. Endianness-aware for multi-byte value display. Can be set to automatically follow the program counter.

### Breakpoints Panel

Manages all active breakpoints. Add breakpoints by address or source line number. Each breakpoint supports:
- **Enable/disable toggle** — Temporarily disable a breakpoint without removing it.
- **Conditional expressions** — Break only when a condition is true (e.g., `A == 0xFF` or `HL > 0x8000`). A condition compares one register with a number: `=` or `==`, `!=`, `<`, `>`, `<=`, `>=`. A register goes by the names its processor's listings use (`S` is the 6502's stack pointer, `X` the 6800's index register), and a 6502 flag may stand where a register does, as 1 or 0: `C == 1`, `Z = 0`.
- **Hit counting** — Track how many times each breakpoint has been reached. The count shows in the row once the machine has paused.
- **Log and carry on** — Under the pencil, a breakpoint can log to the Execution Log in place of pausing, with an expression such as `A` or `(HL)` if one is given.

Memory watchpoints sit below the breakpoints. Each pauses on a write, a read or either, covers one byte or as many as its Bytes field says, and can be switched off from its row without being removed.

### Watch Panel

Define custom watch expressions that are evaluated after each instruction. Expressions can reference registers, memory addresses, or arithmetic combinations. Changed values flash green to draw attention. Previous values are tracked so you can see the progression.

### Stack Panel

Displays the contents of the stack, reading from the current stack pointer upward. Values are shown as 16-bit words (respecting the CPU's endianness) with symbol resolution when available.

### Call Stack Panel

Reconstructs the function call hierarchy by analyzing the stack contents. Return addresses are resolved to the nearest known symbol with offset, showing the chain of subroutine calls that led to the current execution point.

### Execution Log Panel

Records a history of every executed instruction (when logging is enabled), whether the machine runs or is stepped: by Step, Step Over, Step Out or the BASIC step. Each entry shows the address, mnemonic, operands, and any register changes. An interrupt the machine takes is an entry of its own, INT or NMI, with the address it went to. Features:
- **Filtering** — Filter log entries by address range, mnemonic, operands, or register changes to find specific events.
- **Pagination** — Navigate through large execution histories efficiently.
- **CSV export** — Export the log for external analysis.
- **Bounded buffer** — The log keeps the newest 1,000 entries, to bound memory usage.

### Profiler Panel

Tracks how many CPU cycles are spent at each instruction address, revealing performance hotspots. Shows a ranked list of the most-executed addresses with their cycle counts and execution frequencies. Useful for optimizing tight loops and finding performance bottlenecks.

### Bus Tracer Panel

Logs memory read and write transactions, showing which addresses are being accessed, what values are transferred, and which instruction initiated the access. It lists what the logged instructions read and wrote, other than the instruction's own bytes: the newest 200, an instruction's reads before its writes. Useful for understanding I/O behavior and debugging hardware interaction.

### Interrupt Timeline Panel

Picks the interrupt-related events out of the execution log, in order: the instructions that have to do with interrupts (RST, RETI, RETN, EI, DI and the like) and the interrupts the machine took, INT and NMI. Useful for debugging interrupt-driven programs and understanding the timing of hardware interrupts.

### BASIC Debug Panel

When running a BASIC program, this panel shows the BASIC source listing with the currently executing line highlighted. Click on any line number to set a BASIC-level breakpoint. When a BASIC breakpoint is hit, the emulator pauses so you can inspect variables and step through the BASIC program. While this panel is the one in front, Step (the toolbar's button and F11) runs one BASIC line where it otherwise runs one instruction.

### BASIC Variables Panel

Reads the BASIC interpreter's variable storage each time the machine pauses and displays the program's simple variables (numbers, integers and strings; not arrays) with their current values. Provides a read-only view into the running BASIC program's state without needing to add PRINT statements. It reads TRS-80 Level II and Commodore BASIC V2; Level I keeps its variables another way, and the panel says so.

---

## Display Systems

Each emulated machine uses the display appropriate to its original hardware. The IDE renders these using canvas elements and SVG graphics.

The Emulator panel's Screenshot and Record buttons take a picture, and a video, of a screen that is drawn as one: the TRS-80's, the Apple I's and the Commodore 64's. The front panels, the trainers' digits and the terminals are drawn in the page itself, so on those machines the two buttons are not offered and say why.

### Video RAM Displays

- **TRS-80 Screen** — Renders the 64x16 character display by reading video RAM and drawing each character using the TRS-80 character ROM. Supports the optional lowercase modification and multiple character ROM banks (including Kana, GenDon, Teletext, and other alternate character sets).
- **Apple I Screen** — A 40x24 terminal-style display matching the Apple I's video output, with a blinking cursor at the current position.
- **Commodore 64 Screen** — Renders the VIC-II display with configurable border and background colors, supporting the C64's text mode character set.

### Front Panel Displays

- **Altair 8800 Panel** — A faithful reproduction of the Altair's front panel with address LEDs (A15-A0), data LEDs (D7-D0), and status LEDs showing the current bus state. Toggle switches for address/data input and control operations.
- **IMSAI 8080 Panel** — The IMSAI front panel with its distinctive styling, functionally equivalent to the Altair panel with address, data, and status LED rows.

### Seven-Segment Displays

- **SDK-85 Display** — Six-digit seven-segment LED display matching the Intel SDK-85's output format, showing address and data values.
- **MPF-1 Display** — Six-digit seven-segment display for the Microprofessor trainer.
- **KIM-1 Display** — Six-digit display matching the KIM-1's LED output.
- **ET-3400 Display** — Six-digit display for the Heathkit trainer.

### Terminal Displays

- **SBC-85 Terminal** — A text terminal interface for the generic 8085 single-board computer, displaying serial output as scrolling text. It is on two I/O ports: a program sends a character with `OUT 01H` and reads a key with `IN 01H`, and `IN 00H` gives the status (bit 0: a key waits; bit 1: ready to send, always).
- **SWTPC Terminal** — Serial terminal for the SWTPC 6800 system.
- **Terminal panel** — A VT52 on the machine's serial line. On a TRS-80 with the expansion interface it shows what the RS-232 board sends, and what is typed in it comes in at the board's receiver. On the SBC-85 and the SWTPC 6800, whose terminal is their screen, what is typed in it is typed on that terminal; their output is on the screen.
- **Clear** — The terminal's Clear button empties its screen and homes the cursor, as the printer's paper and the BASIC output can be cleared. The machine is told nothing. A machine switch empties it too.
- **Screen reader text** — The TRS-80, Apple I and Commodore 64 screens are pictures, each named for its machine. With **Screen Reader Text** switched on in Settings, what is on the screen is also read to a screen reader, about once a second. It is off unless switched on: it is a whole screen, read again whenever it changes.

### Visual Effects

- **CRT simulation** — Optional phosphor bloom glow and scanline overlay that mimic the look of a vintage CRT monitor. The bloom color and intensity match the selected phosphor type.
- **Phosphor colors** — Choose between green (classic terminal), amber (warm vintage), or white (modern) phosphor simulation. Affects both the text color and the CRT glow.
- **Screen scaling** — Scale the display from 1x to 4x to suit your screen size. CRT effects scale proportionally.
- **Display presets** — Quick-select from preset combinations: Authentic (green phosphor, CRT effects, 2x), Amber CRT, or Modern (white, no effects).

---

## Peripherals

Optional hardware peripherals that can be added to machine configurations for expanded functionality.

| Peripheral | Description |
|------------|-------------|
| **Epson MX-80** | A dot-matrix printer emulation. Programs that send characters to the printer port see their output captured and displayed in the Printer Output panel. Used for programs that generate printed reports or listings. It is plugged into the expansion interface's RS-232 as well: what a program sends from the serial port (an `OUT` to port E8) is printed, and shown in the Terminal panel. |
| **Screen Printer** | A virtual printer that prints the current contents of video RAM as text. Plugging it in docks the Printer Output panel, whose Print Screen button puts what the screen shows onto the paper; block graphics print as spaces. It has no port a program can reach. |
| **Votrax SC-01** | A 64-phoneme speech synthesizer chip. Programs write phoneme codes to the Votrax port and hear synthesized speech through the browser's Web Audio API. Used by TRS-80 speech software. A browser plays it only once the page has been clicked: an agent that starts a machine with one plugged in before that is told its speech is waiting, and the user is asked for the click. |
| **Orchestra-85** | A two-channel 8-bit DAC stereo sound card. Programs write audio sample values to its two ports, B5 and B9, and what they play is heard: each channel's level, as the program sets it, becomes the machine's sound. A browser holds sound back until the page has been clicked; the status bar says so while it does. |
| **Joystick** | The Alpha Products interface for an Atari-type joystick. A program reads the stick at port 0, each bit low while held: up 1, down 2, left 4, right 8, fire 16 (`A=255-INP(0)`). Plugging it in docks the Joystick panel, whose buttons hold the stick; a gamepad holds it too, by its stick or direction pad and any face button. |
| **Exatron Stringy Floppy** | A continuous-loop tape cartridge drive — faster than cassette but slower than floppy disk. Plugging it in docks the Stringy Floppy panel, which loads a wafer from a file, makes a blank one, downloads it with what a program wrote, and ejects it. It is a simplified drive: a program works it through port F8 (status and commands) and port F9 (data). The Exatron unit's own ROM and its bit-serial line are not modelled, so its `@SAVE` and `@LOAD` do not run here. |

---

## Cassette Tape Support

A comprehensive cassette tape subsystem with format conversion, encoding/decoding, and emulated tape I/O.

### Cassette Deck Panel

The emulator includes a visual cassette deck with Load, Rec, Stop, Rewind and Eject, a tape position indicator, and file loading. Load a tape image to play it into the emulated system, or record to capture what a program saves. A loaded tape plays as the machine runs its motor. Stop holds the tape where it is: a TRS-80 takes it on when it next starts the motor. Rewind plays a tape again from its start, which is how one that has played to its end is played again. Where the tape stands and how long it is are shown as time. On a machine with no cassette interface the panel says so, and the Floppy Drive panel says the same of a machine with no floppy drives. The deck names a tape once the machine has read it: a tape it cannot read is refused with the reason, and the tape that was in the deck stays. Where a tape's reader had to leave something out, such as a TZX block it does not play, the deck says so under the tape.

### Tape Format Converter

A standalone tool (at `/tools/tape-converter`) for converting between different retrocomputer cassette tape file formats.

### Container Formats (10)

These are file formats that store tape data on disk:

| Format | Description |
|--------|-------------|
| **TZX** | The ZX Spectrum tape format, with precise pulse timing. The most feature-rich tape container, capable of representing copy-protected and non-standard tape recordings. Every block of version 1.20 that holds signal is read: the data, tone and pulse blocks, direct and CSW recordings (RLE and Z-RLE), and generalized data blocks. Loops, jumps and call sequences are followed. What cannot be played as the tape asks is said where the tape is loaded: a choice of blocks, a request to stop the tape, a block the reader does not know. |
| **TAP (Spectrum)** | A simpler ZX Spectrum format that stores just the data blocks without timing information. Suitable for standard, unprotected programs. |
| **TAP (Commodore)** | The Commodore 64/VIC-20 tape format, storing raw pulse durations. Different from Spectrum TAP despite sharing the extension. |
| **CAS (Atari)** | The Atari 8-bit cassette format, supporting both standard FSK encoding and high-speed PWM turbo loading schemes. |
| **CAS (MSX)** | The MSX cassette format with in-stream leader detection for MSX, SVI-318, and SVI-328 computers. |
| **CAS (TRS-80)** | The TRS-80's own tape file: a leader of zero bytes, the sync byte A5, and the data, at Level II's 500 baud. Known by its leader and sync byte, since Atari and MSX tapes are `.cas` files too. Read by the converter; the emulator's deck gives the same file to the machine as it is. |
| **UEF** | The BBC Micro and Acorn Electron tape format. Chunk-based with optional gzip compression. |
| **DDP** | The Coleco Adam digital data pack format, using 256 x 1024-byte blocks for the Adam's proprietary tape drive. The file is the pack's data, not a recording of it, so the converter shows its bytes with no encoding chosen; the signal it draws and saves as audio is the converter's own, which no Adam reads. |
| **CSW** | Compressed Square Wave — a cross-platform format that stores tape signals as RLE-encoded transitions. Compact representation of any tape signal. |
| **WAV** | Standard audio files. The converter can read tape data from audio recordings using zero-crossing detection, and generate audio files using square wave synthesis for playback on real hardware. It reads PCM at 8, 16, 24 and 32 bits and floating point at 32 and 64, with a plain header or the "extensible" one, from the first channel; a compressed WAV (ADPCM, A-law, mu-law) is not read. A recording made quietly, or one whose signal sits off centre, is read by levels taken from its own swing. It writes 16-bit PCM. |

Where a tape holds a BASIC program, the converter lists it, in nine dialects: TRS-80 Level II, ZX Spectrum, Commodore, Applesoft, MSX, BBC, Color BASIC, Dragon and BASICODE. A program is looked for as its machine writes it to tape: behind the three D3s and the name of a TRS-80's CSAVE, behind the header block of an MSX's, and in the blocks a BBC Micro cuts a file into.

A recording carries something to check it by, and the converter reads it: the ZX Spectrum's, the Apple II's and BASICODE's checksums, the parity bit on every byte of a Commodore or COSMAC tape, and the second copy a Commodore and a TI-99 tape have of everything. What fails is listed beside the decoded bytes, which are given all the same. A Commodore byte or a TI-99 record that is damaged in its first copy is taken from its second.

### Tape Encodings (14)

These are the modulation schemes used by different computers to store digital data on audio tape:

| Encoding | Baud | Description |
|----------|------|-------------|
| **KCS (Kansas City Standard)** | 300 | The universal early standard using FSK at 1200/2400 Hz. Used by the KIM-1, Altair, IMSAI, and SOL-20. |
| **CUTS (Processor Tech)** | 1200 | A high-speed variant of KCS used by the SOL-20, achieving 4x the speed of standard KCS. |
| **BBC Micro** | 1200 | The BBC Micro's tape encoding — 1200 baud FSK with 1 stop bit. |
| **Acorn Atom** | 300 | The Acorn Atom's 300-baud FSK encoding with 1 stop bit. |
| **MSX** | 1200/2400 | MSX tape encoding with selectable baud rate. |
| **BASICODE** | 1200 | A cross-platform broadcast standard that allowed BASIC programs to be transmitted over radio and loaded on multiple computer brands. |
| **Dragon/CoCo** | ~1500 | The Dragon and Tandy CoCo encoding: one cycle of 1200 Hz for a 0 and one of 2400 Hz for a 1, each byte from its lowest bit with no start or stop bit, after 128 bytes of 55H and a 3CH to synchronise on. |
| **ZX Spectrum** | — | A unique pulse-pair width modulation scheme using T-state-counted timing (855/1710 T-states per pulse pair) rather than FSK. |
| **Commodore C64/VIC-20** | — | Triple pulse-width encoding using short, medium, and long pulses to represent different bit patterns. |
| **Atari 8-bit** | 600 | FSK at 3995/5327 Hz, a distinctive high-frequency encoding unique to Atari computers. |
| **Apple II** | — | FSK at 1000/2000 Hz after a 770 Hz header and a sync bit, with a checksum for error detection, as the Monitor ROM writes it. |
| **TI-99/4A** | — | FSK at 690/1379 Hz with error-correction doubling — every byte is written twice for reliability. |
| **COSMAC VIP/ELF** | — | FSK at 800/2000 Hz after four seconds of 0s, each byte with a start bit and a parity bit, for the RCA COSMAC-based hobby computers. |
| **TRS-80 CAS** | 500 | FSK at 735/1470 Hz, the encoding used by the TRS-80's built-in cassette system. Handled directly by the TRS-80 I/O emulation. |

What a tape decodes to can be saved as well as converted: the Hex Dump tab's Download writes a TRS-80 tape as a `.cas`, with its leader and sync byte, and any other tape's bytes as a `.bin`. A WAV recording of a TRS-80 tape becomes the `.cas` an emulator loads.

---

## Floppy Disk Support

Disk drive emulation and format conversion for TRS-80 floppy disk images.

### Disk Drive Panel

The emulator includes a multi-drive floppy disk panel (up to 4 drives) with track position display, format auto-detection, and drag-and-drop file loading. Shows which drive is active and the current head position. Each drive's Download saves its disk as the file it is now, with whatever the running program wrote to it; a disk made with New Disk exists nowhere else until it is downloaded.

Both controllers take the Write Track command, so a DOS can format a disk in a drive: a blank one from New Disk, or one loaded from a file. A JV3 image takes any layout the DOS writes, single or double density, either side, and grows by tracks formatted past its last. A DMK image keeps each track as it was written. A JV1 image is its layout, so it takes only its own: ten single-density sectors of 256 bytes, numbered 0 to 9. An image that cannot hold a layout reports a write fault to the DOS and is left as it was. Read Track gives a track back as it lies on the disk, gaps, marks and CRCs included: a DMK image has the track itself, and a JV1 or JV3 image lays its sectors out as a formatted track holds them.

### Disk Format Converter

A standalone tool (at `/tools/disk-converter`) for converting between TRS-80 floppy disk image formats.

### Supported Formats

| Format | Description |
|--------|-------------|
| **DMK** | David Keil's TRS-80 disk image format. Stores raw track data including sector headers and CRC bytes, preserving the exact magnetic flux layout. Supports single and double density, single and double sided disks. The most complete and widely used format. |
| **JV3** | Jeff Vavasour's third-generation format. Stores sector data with a header table that records each sector's track, sector number, and flags. Supports mixed-density tracks and arbitrary sector layouts. |
| **JV1** | Jeff Vavasour's original simple format. Stores sectors sequentially with no header information — assumes standard single-density, single-sided, 10 sectors per track layout. Used as a fallback for basic disk images. |

### Disk Controllers

- **WD1771** — Western Digital single-density floppy disk controller, emulating the FM-encoded disk interface used by the TRS-80 Expansion Interface.
- **WD1793** — Western Digital double-density controller, supporting both FM and MFM encoding for higher-capacity disk access.

---

## Keyboard & Input

Each machine uses the keyboard input method appropriate to its original hardware. The IDE translates host keyboard events to the correct format for the emulated system.

| Input Type | Description |
|------------|-------------|
| **Keyboard Matrix** | Used by the TRS-80 and Commodore 64. The host keyboard is mapped to the machine's key matrix, where each key corresponds to a specific row/column intersection that the CPU reads through memory-mapped I/O. |
| **PIA Keyboard** | Used by the Apple I. Keyboard input goes through a PIA (Peripheral Interface Adapter) chip, which sets a data-ready flag that the CPU polls. |
| **Serial Keyboard** | Used by terminal-based systems (SBC-85, SWTPC 6800). Keystrokes are sent as ASCII bytes through a serial/UART interface. |
| **Hex Keypad** | Used by trainer computers (SDK-85, MPF-1, KIM-1, ET-3400). A 16-key hexadecimal keypad (0-9, A-F) plus function keys, mapped through a keyboard controller chip. |
| **Front Panel** | Used by the Altair 8800 and IMSAI 8080. Input is entered by toggling physical switches for address and data bits, then pressing control switches to deposit values, examine memory, or start/stop execution. |

### Typing on a Touch Screen

A phone or a tablet has no keys for the page to hear. Where the screen is touched and the machine takes typing, the emulator's controls show a **Keyboard** button: it brings up the on-screen keyboard, and what is typed there is typed on the machine, a key at a time, held long enough for the machine to scan it. Enter and Backspace are the machine's own. The button waits for the machine to run, since a machine that is not running reads no keys. A machine worked from its front panel takes no typed text and is not offered one.

### Keyboard Map Panel

Your keyboard, drawn with the keys of it the loaded machine takes: a key the machine has none for is dimmed, and so is one of a key's two characters where the machine takes only the other (a TRS-80 types `6` and `&` and has no `^`). It is asked of the handler the keys go through, so it cannot say other than what a press does. A key lights while it is held, by where it is on the keyboard, so Shift and 1 light the 1; a key typed into the editor is not the machine's and lights nothing, and every key is let go when the window loses the keyboard. A trainer is shown its own keypad, of which the sixteen digits are typed from your keyboard and the rest pressed on the keypad beside the display. A machine worked from a front panel takes no typing, and the panel says so. A US layout is drawn.

---

## Layout & UI

The IDE uses a dockable panel system that lets you arrange your workspace freely.

### Dockable Panels

All panels (editor, display, debugger views, peripherals) live in a FlexLayout-based dock system. Drag panels to rearrange, resize by dragging borders, and stack panels as tabs. The layout saves automatically and persists across sessions.

### Panel Categories

Panels are organized into four categories for the View menu:

- **Code** — Editor, Output/Problems, BASIC Output, Project Tree
- **Emulator** — Display, Terminal, Configuration, Cassette Deck, Floppy Drive, Keyboard Map
- **Debug** — Disassembly, Registers, Stack, Call Stack, Breakpoints, Watch, Memory
- **Analysis** — Execution Log, Profiler, Bus Tracer, Interrupt Timeline, BASIC Debug, BASIC Variables, Instruction Explorer, Tutorials

### Toolbar

The top toolbar provides quick access to:
- Machine selection dropdown for switching between emulated systems
- Assembly/BASIC mode toggle
- Assemble button with auto-assemble option
- Example program browser
- Display preset selector
- Settings, keyboard shortcuts, and sharing controls

### Status Bar

The bottom status bar shows at a glance:
- Current machine name and CPU type
- Run state (running, paused, stopped)
- Effective clock speed
- Program counter value
- Total cycle count

### Settings

Configurable preferences including:
- Display settings (phosphor color, CRT effects, screen scale)
- Editor settings (font size, auto-assemble)
- Debugging settings (track PC, execution logging)

### Project Management

A project tree panel supports multi-file projects. Create named projects, add multiple source files, and switch between them. Projects are persisted in the browser's local storage. A project belongs to the machine it was created on: opening one of its files switches the IDE to that machine, so the file is assembled for the right processor.

### Instruction Explorer

A searchable reference for all CPU instructions. Look up any mnemonic to see its description, operand formats, affected flags, byte size, and cycle count. Useful as a quick reference while writing assembly code.

### Tutorial Panel

Built-in tutorials that guide you through using the IDE and writing your first assembly program: two for the Z80 on a TRS-80, and one each for the 8080 on an Altair 8800, the 6502 on a KIM-1 and the 6800 on a Heathkit ET-3400. Each says the processor and the machine it is written on. A tutorial can be read on any machine; its code is loaded only where the processor in use runs it (an 8085 runs an 8080's, a 6510 a 6502's), and the tutorials for the machine in use are listed first.

### Toast Notifications

Non-intrusive notifications for assembly results, file operations, and system messages. Auto-dismiss after a few seconds.

---

## Sharing & Export

Multiple ways to save and share your work.

| Feature | Description |
|---------|-------------|
| **URL sharing** | Generate a compact URL that encodes your source code, selected machine, and settings. Share the link and the recipient opens the IDE with your exact program loaded — no file transfers needed. A link is `#share=2:` and the program compressed, in URL-safe base64; a link made before (`#share=` and plain base64) still opens. Share says when a link is long enough that some services may cut it short, and does not copy one too large to arrive whole. |
| **Download source** | Save your assembly or BASIC source code as a `.asm` or `.bas` text file (Ctrl+Shift+S). |
| **Open file** | Open a source file from your own disk with the toolbar's Open File: a `.bas` goes to the BASIC program and anything else to the assembly one, under the file's name. Line endings of any kind are read. A file that is not text, or a BASIC listing on a machine with no BASIC, is refused with the reason. |
| **Files** | The strip under the toolbar keeps the assembly program as a file in the site's Files: it names the program's file, marks an edit the file does not have, and has Open, Save and Save As. Open on an assembly source in Files opens it here. A source is read as Open File reads one, into the assembly program. The file is the program's until another program is put in the editor (a machine switch, an example, a saved program, a share link, a project's file, a file from your disk), so Save never writes one program over another's file. The strip is not shown for the BASIC program, which has no file type in Files, nor for a project's file, which its project holds. The browser's own copy of each machine's program is kept as before. |
| **Download binary** | Export the assembled program as a file another emulator, a programmer or the real machine can load. Ctrl+Shift+E gives the machine's own kind of file: a PRG on the C64, a CMD on the TRS-80 (Level II), S19 on the SWTPC 6800, and the bytes alone on the rest. The Output panel's download button offers every kind: raw binary, Commodore PRG, TRS-80 CMD, Intel HEX and Motorola S19. All but the raw binary carry the address each stretch of the program loads at. A TRS-80 CMD is saved as `.cmd.bin`: Windows runs a file named `.cmd` as a script, so take the `.bin` off where a TRS-80 or an emulator wants the other name. A machine says which is its own with `programFormat` in its JSON. |
| **Assembly listing** | Download the full assembly listing showing addresses, hex bytes, and source lines side by side — useful for documentation and debugging on paper. |
| **Project export** | Export an entire multi-file project as a ZIP archive containing all source files and a project manifest. Import ZIP files to restore projects. |
| **Auto-save** | Source code and settings are automatically saved to the browser's local storage as you type, so your work is preserved across page reloads and browser restarts. |
| **ROM persistence** | Uploaded ROM files are stored in IndexedDB so they don't need to be re-uploaded each session. |

---

## Getting Started

The IDE is one of the RetroStack web tools: the repository's root README covers
installation, `npm run dev` and the test commands. It is served at `/tools/ide`; the
syntax converter, disassembler and the tape and disk converters are their own pages at
`/tools/assembly-converter`, `/tools/disassembler`, `/tools/tape-converter` and
`/tools/disk-converter`. The icon reference lives at `/dev/ide-icons`.

Machine ROMs are user-supplied and live in `public/roms/` (gitignored); the IDE offers an
upload dialog for whatever a machine needs and is missing. Reference material — opcode
tables, monitor listings and a few historical ROM dumps one test reads — is parked in the
repository's gitignored `research/Z80/` folder.

### Layout

- `components/` — debugger panels, editor, emulator displays, dockable layout, toolbar UI
- `lib/core/` — the headless emulator: assembler, BASIC, converter, debugger, machine, peripherals, the Web Worker
- `lib/cpu/` — the six CPU cores · `lib/machines/` — machine configurations · `lib/types/` — shared types
- `store/` — zustand stores · `views/` — the pages listed above
- `__tests__/` beside each of those — the Jest suites, next to what they test
- `testing/` — what the suites share: machine harnesses, the in-process emulator, ROM and
  disk fixtures, and the setup and fakes of the suites that render

`lib/core`, `lib/cpu` and `lib/types` ship inside the Web Worker bundle and must stay
free of React and main-thread modules; ESLint enforces that.

### Tech Stack

- **Next.js 16** — React framework with App Router
- **React 19** — UI components
- **Monaco Editor** — Code editing (self-hosted under `/monaco/vs`)
- **FlexLayout React** — Dockable panel system
- **Zustand** — State management
- **Tailwind CSS 4** — Styling
- **Web Workers** — Background emulation
- **Jest** — Testing
