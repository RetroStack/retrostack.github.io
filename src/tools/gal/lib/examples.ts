/**
 * Built-in Example Code
 * =====================
 *
 * This file contains example GAL source files that users can load
 * to learn the syntax and test the compiler.
 */

export interface Example {
  name: string;
  description: string;
  galType: string;
  code: string;
}

export const EXAMPLES: Example[] = [
  {
    name: 'Simple Gates',
    description: 'Basic combinational logic (AND, OR, NOT)',
    galType: 'GAL16V8',
    code: `GAL16V8
Bsp.1

B  C   D   E   F  G  H  I  J  GND
K  NC  NC  NC  Z  Y  X  W  A  VCC


 W = A * B * C
/X = D * E
 Y = F + G
 Z = H * I + J * K


DESCRIPTION:

format of the boolean equations:

  output pin = boolean function of input and output pins

  in this mode is no feedback of output pins allowed, this means that an output
  pin can not be a function of output pins again


 *: AND
 +: OR
 /: NEGATION

 Example: Pin Y is HIGH if pin F OR pin G is HIGH, else Y will be LOW.

	  Y = F + G
`,
  },
  {
    name: '4-Bit Counter',
    description: 'Registered outputs with clock',
    galType: 'GAL16V8',
    code: `GAL16V8
Counter

Clock D0    D1    D2    D3    Set   Clear NC    NC   GND
/OE   NC    NC    NC    NC    Q3    Q2    Q1    Q0   VCC



Q0.R =   /Clear *  Set *  D0
       + /Clear * /Set * /Q0


Q1.R =   /Clear *  Set *  D1
       + /Clear * /Set * /Q1 *  Q0
       + /Clear * /Set *  Q1 * /Q0


Q2.R =   /Clear *  Set *  D2
       + /Clear * /Set *  Q2 * /Q1
       + /Clear * /Set *  Q2 * /Q0
       + /Clear * /Set * /Q2 *  Q1 *  Q0


Q3.R =   /Clear *  Set *  D3
       + /Clear * /Set *  Q3 * /Q2
       + /Clear * /Set *  Q3 * /Q1
       + /Clear * /Set *  Q3 * /Q0
       + /Clear * /Set * /Q3 *  Q2 *  Q1 *  Q0




DESCRIPTION

this is a 4-Bit-Counter

registered outputs are signed with the suffix .R


 Pin 'Set' HIGH while clock signal (LOW-HIGH) at pin 'Clock':
        load Q0-Q3 with state of D0-D3

 Pin 'Clear' HIGH while clock signal:
        Q0-Q3 are cleared

 Clock signal while pins 'Set' and 'Clear' are LOW:
        increment counter
`,
  },
  {
    name: 'Tristate Outputs',
    description: 'Tristate outputs with enable control',
    galType: 'GAL16V8',
    code: `GAL16V8
Exa.2

A  B  C  D  E  F  G  NC NC GND
NC NC NC NC NC NC Y3 Y2 Y1 VCC


Y1.T = B

Y2.T = C + D

Y3.T = /G


Y1.E = /A

Y3.E = E * F


DESCRIPTION

 tristate output:  pinname.T
 tristate control: pinname.E
`,
  },
  {
    name: 'GAL22V10 Example',
    description: 'AR/SP and feedback demonstration',
    galType: 'GAL22V10',
    code: `GAL22V10
22V10

Clock   A       B  C  D  E       F       NC NC NC NC GND
SyncPre AsyncRe NC NC NC Enable2 Enable1 Y4 Y3 Y2 Y1 VCC


Y1.R  = A * B
Y1.E  = Enable1

Y2.R  = C
Y2.E  = Enable2 * Y4

Y3    = Enable2 * Y4

Y4    = D + E + F


AR    = F * AsyncRe

SP    = SyncPre


DESCRIPTION
To define the asynchronous reset and the synchronous preset you can use
the keywords AR and SP. But this keywords can't be used as pin names.
For AR and SP is one product term allowed.
`,
  },
  {
    name: 'GAL20RA10 Example',
    description: 'Per-output clock control',
    galType: 'GAL20RA10',
    code: `GAL20RA10
20RA10

/PL Set Enable1 Enable2 Clock1  Clock2 NC NC NC NC NC GND
/OE NC  NC      ResetB1 ResetA1 D2     D1 Y4 Y3 Y2 Y1 VCC


Y1.R     =  D1
Y1.E     =  Enable1
Y1.CLK   =  Clock1
Y1.ARST  =  ResetA1 * ResetB1
Y1.APRST =  Set

Y2  =  Set + D1

/Y3.R  =  D2
Y3.E   =  Enable2
Y3.CLK =  Clock2

Y4.T   =  /D1 + /D2
Y4.E   =  /Enable2


DESCRIPTION
To define the clock, asynchronous reset and asynchronous preset for registered
outputs you can use the suffixes .CLK, .ARST and .APRST.
Clock must be defined for every register output whereas async. reset and async.
preset are optional.
`,
  },
];

/**
 * Whether a source is somebody's own design: neither empty nor an example as
 * it is bundled. The page keeps one copy of the source, so replacing such a
 * source loses it; an example can be had again from the menu.
 */
export function isOwnDesign(source: string): boolean {
  return source.trim() !== '' && !EXAMPLES.some((example) => example.code === source);
}

/**
 * Get an example by name.
 */
export function getExampleByName(name: string): Example | undefined {
  return EXAMPLES.find((e) => e.name === name);
}

/**
 * Get examples for a specific GAL type.
 */
export function getExamplesByGalType(galType: string): Example[] {
  return EXAMPLES.filter((e) => e.galType === galType);
}
