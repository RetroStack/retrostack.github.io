# Oscilloscope captures

Captures from a Siglent SDS1104X-E (and other SDS1000X-E scopes) can be attached to the pins they were measured on. The viewer shows them in the inspector when their net is selected, on a screen styled like the scope's.

## Recording a capture

1. Probe the pin, for example Z40 pin 6, the Z80's clock input, and set the scope up until the screen shows what you want to keep.
2. Save it as CSV: **Save/Recall → Save → CSV**, with **Para Save** on so the file records the time base and vertical settings, to a USB stick.
3. Add it to the project:

   ```
   npm run schematics:capture -- --project trs80-model-i-g-e1 --file /Volumes/USB/SDS00001.CSV \
     --probe C1=Z40:6 --title "Z80 clock at Z40 pin 6" --date 2026-09-26
   ```

   - `--probe C1=Z40:6` ties channel C1 to a pin, given as reference and pin number. `--probe C2=net:/CPU/ZCLK` ties a channel to a net instead. Pins are better anchors: they survive renamed nets.
   - Every anchor is checked against the project's last import; the command refuses pins and nets the design does not have.
   - Channels without `--probe` are kept but not attached.
   - `--text` adds a description, `--id` sets the file name (from the title by default), and `--replace` overwrites a capture with the same id.
4. Run `npm run dev`, open the project in the KiCad Viewer (`/tools/schematics/<id>/`) and select the pin's net to see it, then commit `public/data/schematics/<id>/annotations/`.

Notes and pictures (such as the scope's own screenshots, saved as PNG) are added the same way:

```
npm run schematics:note -- --project trs80-model-i-g-e1 --anchor Z40:6 --title "Clock source" --text "Divided from the 10.6445 MHz crystal"
npm run schematics:note -- --project trs80-model-i-g-e1 --anchor Z40:6 --title "Clock on the scope" --image SDS00002.PNG
```

## What is stored

`annotations/captures/<id>.json` keeps:

- the instrument (model, serial, firmware), when the file names it;
- the source file's name and SHA-256;
- the first sample's time relative to the trigger, and the sample interval;
- the record length and the horizontal setting (seconds per division);
- each channel's name, unit, volts per division, offset and samples.

Records of up to 16,384 samples are kept whole. Longer ones, up to the scope's 14 million points, are reduced in a single streaming pass to min/max buckets (4,096 to 8,191 of them, each a power of two samples wide). A glitch between two stored points is never lost. Values keep 6 significant digits, more than the scope's 8-bit samples carry.

The CSV reader accepts what firmware versions differ in: `Sample Rate` or `Sample Interval`, `CH1:` prefixes, trailing commas, CRLF line ends, a byte-order mark, `Second,Volt` or `Second,Value`, and files saved with Para Save off (the sample interval then comes from the time column). Each column after time is one channel.

## Measured and synthetic data

Every capture and picture records its `provenance`. `measured` means it came from real hardware. `synthetic` means it was generated to show the feature. The viewer shows synthetic data with a "Simulated example — not a measurement" badge on the scope screen. The TRS-80 Rev G example's captures are synthetic until real measurements replace them.

`npm run schematics:examples` regenerates them. For each example, a seeded generator writes the exact CSV text an SDS1104X-E saves: the header, 14 divisions of samples centred on the trigger, and values digitised at 25 codes per division in 8 bits. The same code as `schematics:capture` then reads it back. The timing comes from the schematic and the chip data sheets:

- the Z80 clock at Z40 pin 6, the 10.6445 MHz master clock divided by 6 in Z56;
- the master oscillator at Z42 pin 6 next to the divider output, Z56 pin 8;
- a Z80 opcode fetch on CLK, /M1, /MREQ and /RD;
- composite sync at Z5 pin 8 next to HDRV, Z50 pin 11, at 672 master clocks per line.

The CSV files land in `.cache/schematics/example-captures/`; only the captures are committed.

## Not verified yet

No real multi-channel export has been available. The reader assumes each displayed channel adds a column after time and takes channel names from the column headers or the `Source` line. A real two-channel CSV (saved with Para Save on) would settle this and become a test fixture.
