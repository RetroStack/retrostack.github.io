/**
 * Typed CPU state interfaces for each supported architecture.
 * These provide compile-time type safety when consuming CPU state
 * (e.g., in the condition evaluator, register panel, execution log).
 *
 * The generic `Record<string, unknown>` from `CpuComponent.getState()`
 * can be narrowed to one of these based on the machine's CPU type.
 */

export interface Z80State {
  a: number; f: number; b: number; c: number; d: number; e: number; h: number; l: number;
  a_: number; f_: number; b_: number; c_: number; d_: number; e_: number; h_: number; l_: number;
  ix: number; iy: number; sp: number; pc: number; i: number; r: number;
  iff1: boolean; iff2: boolean; im: number;
  halted: boolean;
}

export interface I8080State {
  a: number; f: number; b: number; c: number; d: number; e: number; h: number; l: number;
  sp: number; pc: number;
  halted: boolean;
  inte: boolean;
}

export interface I8085State extends I8080State {
  mask55: boolean; mask65: boolean; mask75: boolean;
  pending55: boolean; pending65: boolean; latch75: boolean;
  trapPending: boolean;
  sid: boolean; sod: boolean;
}

export interface M6502State {
  a: number; x: number; y: number; sp: number; pc: number; p: number;
  halted: boolean;
  variant: string;
  flags: { N: boolean; V: boolean; D: boolean; I: boolean; Z: boolean; C: boolean };
  ioDirection?: number;
  ioPort?: number;
}

export interface M6800State {
  a: number; b: number;
  ix: number; sp: number; pc: number; ccr: number;
  halted: boolean;
  wai: boolean;
}

/** Union of all CPU state types */
export type CpuState = Z80State | I8080State | I8085State | M6502State | M6800State;
