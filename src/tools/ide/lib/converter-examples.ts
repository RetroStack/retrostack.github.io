/**
 * The Assembly Converter's sample programs, one per CPU family.
 *
 * The toolbar's "Load example" and the agent's `asmconv_load_example` both
 * load them through `loadConverterExample`.
 *
 * @module tools/ide/lib/converter-examples
 */

import { useConverterStore } from "@/tools/ide/store/converter-store";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

export interface ConverterExample {
  label: string;
  fromVariant: SyntaxVariant;
  fromCpu: string;
  code: string;
}

export const CONVERTER_EXAMPLES: readonly ConverterExample[] = [
  {
    label: "Z80 Zilog — Hello World",
    fromVariant: "z80-zilog",
    fromCpu: "z80",
    code: `; Z80 Hello World
; Print string to console output

        .ORG    0x4000

START:  LD      HL,MESSAGE    ; Point to string
LOOP:   LD      A,(HL)        ; Get character
        OR      A             ; Check for zero
        JR      Z,DONE        ; If zero, we're done
        OUT     (0x01),A      ; Output character
        INC     HL            ; Next character
        JR      LOOP          ; Repeat

DONE:   HALT                  ; Stop

MESSAGE:
        .DB     "Hello, World!", 0x0D, 0x0A, 0
`,
  },
  {
    label: "8080 Intel — Counter",
    fromVariant: "i8080-intel",
    fromCpu: "i8080",
    code: `; Intel 8080 Counter
; Counts from 0 to 255 and outputs each value

        ORG     0000H

START:  MVI     A,00H         ; Start at 0
LOOP:   OUT     01H           ; Output value
        INR     A             ; Increment
        JNZ     LOOP          ; Loop until wrap
        HLT                   ; Done
`,
  },
  {
    label: "6502 Standard — Add Bytes",
    fromVariant: "m6502-standard",
    fromCpu: "m6502",
    code: `; 6502 Add Two Bytes
; Add values at $10 and $11, store in $12

        .ORG    $0200

START   CLC                   ; Clear carry
        LDA     $10           ; Load first byte
        ADC     $11           ; Add second byte
        STA     $12           ; Store result
        BCC     DONE          ; No overflow
        LDA     #$01          ; Set overflow flag
        STA     $13
DONE    RTS                   ; Return
`,
  },
  {
    label: "6800 Motorola — Memory Fill",
    fromVariant: "m6800-motorola",
    fromCpu: "m6800",
    code: `; 6800 Memory Fill
; Fill 256 bytes at $0100 with $FF

        ORG     $0200

START   LDX     #$0100        ; Start address
        LDAA    #$FF          ; Fill value
LOOP    STAA    $00,X         ; Store byte
        INX                   ; Next address
        CPX     #$0200        ; Done?
        BNE     LOOP          ; Not yet
        SWI                   ; Halt
`,
  },
];

/** Put an example in the source pane, with its CPU and syntax as the source side. */
export function loadConverterExample(example: ConverterExample): void {
  const store = useConverterStore.getState();
  store.setFromCpu(example.fromCpu);
  store.setFromVariant(example.fromVariant);
  store.setInputSource(example.code);
}
