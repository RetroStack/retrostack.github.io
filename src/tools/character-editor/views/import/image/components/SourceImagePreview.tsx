/**
 * The image importer's source image, as it is being read: the sheet, turned
 * as the options say, under its alignment lines, the pixels recognised as
 * ink, the outline of every cell that becomes a character, and the points of
 * a pick under way. A click on it, while a pick is under way, is a point.
 */
"use client";

import { gridIndexFor, type ImageImportOptions, type ImageParseResult } from "@/tools/character-editor/lib/import/imageImport";
import type { PickerState } from "@/tools/character-editor/lib/import/imagePicker";
import type { ShownSheet } from "@/tools/character-editor/lib/import/imagePreview";

export interface SourceImagePreviewProps {
  /** The sheet as it is shown. */
  rotatedPreview: ShownSheet;
  /** What the options read off the sheet, when there is a sheet to read. */
  parseResult: ImageParseResult | null;
  options: ImageImportOptions;
  /** Where the alignment lines start. */
  gridLineOffsetX: number;
  gridLineOffsetY: number;
  picker: PickerState;
  handleImageClick: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export function SourceImagePreview({
  rotatedPreview,
  parseResult,
  options,
  gridLineOffsetX,
  gridLineOffsetY,
  picker,
  handleImageClick,
}: SourceImagePreviewProps) {
  return (
    <div className="card-retro p-3 flex-shrink-0">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-400">
          Source Image
          {picker.mode && (
            <span className="ml-2 text-retro-pink animate-pulse">— Click to pick point</span>
          )}
        </span>
        <div className="flex items-center gap-3">
          {parseResult && (
            <span className="text-xs text-gray-400">
              {parseResult.columns} × {parseResult.rows}
            </span>
          )}
          {rotatedPreview.imageData && (
            <span className="text-xs text-gray-400">
              {rotatedPreview.imageData.width} x {rotatedPreview.imageData.height} px
              {options.rotation !== 0 && ` (rotated ${options.rotation.toFixed(2)}°)`}
            </span>
          )}
        </div>
      </div>
      <div
        className={`relative overflow-auto rounded bg-black/50 ${
                picker.mode ? "cursor-crosshair ring-2 ring-retro-pink/50" : ""
              }`}
        style={{ width: "510px", height: "700px" }}
        onClick={picker.mode ? handleImageClick : undefined}
      >
        <div
          className="relative"
          style={{
            width: rotatedPreview.imageData ? rotatedPreview.imageData.width : "100%",
            height: rotatedPreview.imageData ? rotatedPreview.imageData.height : "100%",
            minWidth: "100%",
            minHeight: "100%",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rotatedPreview.url || ""}
            alt="Source image"
            className="block"
            style={{
              imageRendering: "pixelated",
              width: rotatedPreview.imageData ? rotatedPreview.imageData.width : "auto",
              height: rotatedPreview.imageData ? rotatedPreview.imageData.height : "auto",
            }}
          />
          {/* Alignment grid lines for rotation help */}
          {rotatedPreview.imageData && (
            <svg
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                width: rotatedPreview.imageData.width,
                height: rotatedPreview.imageData.height,
              }}
              viewBox={`0 0 ${rotatedPreview.imageData.width} ${rotatedPreview.imageData.height}`}
            >
              {/* Horizontal lines every 50 pixels with offset */}
              {Array.from({ length: Math.ceil((rotatedPreview.imageData.height + 50) / 50) }).map(
                (_, i) => {
                  const y = gridLineOffsetY + i * 50;
                  if (y < 0 || y > rotatedPreview.imageData!.height) return null;
                  return (
                    <line
                      key={`h-line-${i}`}
                      x1={0}
                      y1={y}
                      x2={rotatedPreview.imageData!.width}
                      y2={y}
                      stroke={i % 2 === 0 ? "rgba(0, 255, 255, 0.8)" : "rgba(0, 255, 255, 0.5)"}
                      strokeWidth={i % 2 === 0 ? 2 : 1}
                      strokeDasharray={i % 2 === 0 ? "none" : "4,4"}
                    />
                  );
                },
              )}
              {/* Vertical lines every 50 pixels with offset */}
              {Array.from({ length: Math.ceil((rotatedPreview.imageData.width + 50) / 50) }).map(
                (_, i) => {
                  const x = gridLineOffsetX + i * 50;
                  if (x < 0 || x > rotatedPreview.imageData!.width) return null;
                  return (
                    <line
                      key={`v-line-${i}`}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={rotatedPreview.imageData!.height}
                      stroke={i % 2 === 0 ? "rgba(0, 255, 255, 0.8)" : "rgba(0, 255, 255, 0.5)"}
                      strokeWidth={i % 2 === 0 ? 2 : 1}
                      strokeDasharray={i % 2 === 0 ? "none" : "4,4"}
                    />
                  );
                },
              )}
            </svg>
          )}
          {/* Recognized pixels overlay */}
          {rotatedPreview.imageData && parseResult && (
            <svg
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                width: rotatedPreview.imageData.width,
                height: rotatedPreview.imageData.height,
              }}
              viewBox={`0 0 ${rotatedPreview.imageData.width} ${rotatedPreview.imageData.height}`}
            >
              {/* Render recognized pixels for each character */}
              {Array.from({ length: parseResult.rows }).map((_, row) =>
                Array.from({ length: parseResult.columns }).map((_, col) => {
                  const charIndex = gridIndexFor(
                    options.readingOrder,
                    row,
                    col,
                    parseResult.rows,
                    parseResult.columns,
                  );
                  if (charIndex >= parseResult.characters.length) return null;

                  const character = parseResult.characters[charIndex];
                  // Character size in source pixels
                  const srcCharWidth = options.charWidth * options.pixelWidth;
                  const srcCharHeight = options.charHeight * options.pixelHeight;
                  const srcGapX = options.gapX;
                  const srcGapY = options.gapY;

                  const charX = options.offsetX + col * (srcCharWidth + srcGapX);
                  const charY = options.offsetY + row * (srcCharHeight + srcGapY);

                  // Render each "on" pixel
                  return character.pixels.map((pixelRow, py) =>
                    pixelRow.map((isOn, px) => {
                      if (!isOn) return null;
                      return (
                        <rect
                          key={`recognized-${charIndex}-${py}-${px}`}
                          x={charX + px * options.pixelWidth}
                          y={charY + py * options.pixelHeight}
                          width={options.pixelWidth}
                          height={options.pixelHeight}
                          fill="rgba(0, 255, 0, 0.5)"
                        />
                      );
                    }),
                  );
                }),
              )}
            </svg>
          )}
          {/* Character grid overlay */}
          {rotatedPreview.imageData && parseResult && (
            <svg
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                width: rotatedPreview.imageData.width,
                height: rotatedPreview.imageData.height,
              }}
              viewBox={`0 0 ${rotatedPreview.imageData.width} ${rotatedPreview.imageData.height}`}
            >
              {/* Render character cells */}
              {Array.from({ length: parseResult.rows }).map((_, row) =>
                Array.from({ length: parseResult.columns }).map((_, col) => {
                  const charIndex = gridIndexFor(
                    options.readingOrder,
                    row,
                    col,
                    parseResult.rows,
                    parseResult.columns,
                  );
                  if (charIndex >= parseResult.characters.length) return null;

                  // Calculate source pixel position for this character
                  // Character size in source pixels
                  const srcCharWidth = options.charWidth * options.pixelWidth;
                  const srcCharHeight = options.charHeight * options.pixelHeight;
                  // Gap and offset are already in source pixels (not multiplied by pixel size)
                  const srcGapX = options.gapX;
                  const srcGapY = options.gapY;

                  const x = options.offsetX + col * (srcCharWidth + srcGapX);
                  const y = options.offsetY + row * (srcCharHeight + srcGapY);

                  return (
                    <g key={`char-${row}-${col}`}>
                      {/* Character boundary */}
                      <rect
                        x={x}
                        y={y}
                        width={srcCharWidth}
                        height={srcCharHeight}
                        fill="rgba(236, 72, 153, 0.25)"
                        stroke="rgba(236, 72, 153, 0.85)"
                        strokeWidth={1}
                      />
                      {/* Pixel grid within character (only show if pixel size > 1) */}
                      {(options.pixelWidth > 1 || options.pixelHeight > 1) &&
                        Array.from({ length: options.charHeight }).map((_, py) =>
                          Array.from({ length: options.charWidth }).map((_, px) => (
                            <rect
                              key={`pixel-${py}-${px}`}
                              x={x + px * options.pixelWidth}
                              y={y + py * options.pixelHeight}
                              width={options.pixelWidth}
                              height={options.pixelHeight}
                              fill="none"
                              stroke="rgba(80, 200, 220, 0.6)"
                              strokeWidth={0.5}
                            />
                          )),
                        )}
                    </g>
                  );
                }),
              )}
            </svg>
          )}
          {/* Picker points overlay */}
          {picker.mode && picker.points.length > 0 && rotatedPreview.imageData && (
            <svg
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                width: rotatedPreview.imageData.width,
                height: rotatedPreview.imageData.height,
              }}
              viewBox={`0 0 ${rotatedPreview.imageData.width} ${rotatedPreview.imageData.height}`}
            >
              {picker.points.map((point, idx) => (
                <g key={`picker-point-${idx}`}>
                  {/* Crosshair */}
                  <line
                    x1={point.x - 10}
                    y1={point.y}
                    x2={point.x + 10}
                    y2={point.y}
                    stroke="#00ff00"
                    strokeWidth={2}
                  />
                  <line
                    x1={point.x}
                    y1={point.y - 10}
                    x2={point.x}
                    y2={point.y + 10}
                    stroke="#00ff00"
                    strokeWidth={2}
                  />
                  {/* Point marker */}
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={4}
                    fill="#00ff00"
                    stroke="white"
                    strokeWidth={1}
                  />
                  {/* Point label */}
                  <text
                    x={point.x + 8}
                    y={point.y - 8}
                    fill="#00ff00"
                    fontSize={12}
                    fontWeight="bold"
                  >
                    {idx + 1}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
