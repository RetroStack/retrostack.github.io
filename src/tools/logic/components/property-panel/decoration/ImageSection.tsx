"use client";

import { MAX_FILE_INPUT_BYTES } from "@/core/agent/lib/files";
import { NumberField } from "@/core/components/NumberField";
import { panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
import { ToggleSwitch } from "@/tools/logic/components/property-panel/ToggleSwitch";
import { notAnImageNotice, pictureTooLargeNotice } from "@/tools/logic/lib/notices";
import { useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import type { ImageDecoration } from "@/tools/logic/lib/types";

/** Image properties section */
export function ImageSection({
  decoration,
  onPropertyChange,
}: {
  decoration: ImageDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  const { showNotice } = useSchematicFile();
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // `accept` only suggests: a file dropped on the input, or picked with the
    // picker set to all files, is read like any other. One that is no image
    // became the frame's picture, drew as a broken one, and was dropped
    // without a word the next time the sheet was read back.
    if (!file.type.startsWith("image/")) {
      showNotice(notAnImageNotice(file.name));
      e.target.value = "";
      return;
    }

    // The picture is kept in the sheet's file as text, a third longer than
    // it is. An agent's call may bring 16 MB; the panel took any size.
    if (file.size > MAX_FILE_INPUT_BYTES) {
      showNotice(pictureTooLargeNotice(file.name, file.size, MAX_FILE_INPUT_BYTES));
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const imageData = event.target?.result as string;
      onPropertyChange("imageData", imageData);
      onPropertyChange("filename", file.name);
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Image</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Upload</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ width: 100, fontSize: 11 }}
          />
        </div>
        {decoration.filename && (
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>File</span>
            <span style={{ ...panelStyles.value, fontSize: 11, maxWidth: 80, overflow: "hidden", textOverflow: "ellipsis" }}>
              {decoration.filename}
            </span>
          </div>
        )}
        {!decoration.imageData && (
          <div style={{ color: "var(--status-warn)", fontSize: 11, marginTop: 8 }}>
            No image selected. Please upload an image.
          </div>
        )}
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Position & Size</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.position.x}
            onCommit={(value) =>
              onPropertyChange("position", { ...decoration.position, x: value })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.position.y}
            onCommit={(value) =>
              onPropertyChange("position", { ...decoration.position, y: value })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Width</span>
          <NumberField
            integer={false}
            value={decoration.width}
            onCommit={(value) => onPropertyChange("width", value)}
            min={20}
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Height</span>
          <NumberField
            integer={false}
            value={decoration.height}
            onCommit={(value) => onPropertyChange("height", value)}
            min={20}
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Options</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Keep Aspect</span>
          <ToggleSwitch
            label="Keep Aspect"
            checked={decoration.preserveAspectRatio !== false}
            onChange={(checked) => onPropertyChange("preserveAspectRatio", checked)}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Border Radius</span>
          <NumberField
            integer={false}
            value={decoration.borderRadius ?? 0}
            onCommit={(value) => onPropertyChange("borderRadius", value)}
            min={0}
            style={panelStyles.input}
          />
        </div>
      </div>
    </>
  );
}
