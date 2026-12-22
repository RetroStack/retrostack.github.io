"use client";

/**
 * ActionToolbar Component
 *
 * Right-side vertical toolbar with selection and manipulation tools.
 * Contains: Select/Pan modes, multi-select toggle, lock/unlock, group/ungroup,
 * and expandable tool groups for layer order, alignment, distribution,
 * and transform (rotation + flip) operations.
 * Only visible in edit mode.
 */

import { memo, useCallback, useMemo } from "react";
import { useSchematicMode, useSchematicDocument, useSchematicSelection, useSchematicActions } from "@/tools/logic/lib/SchematicContext";
import { IconButton } from "@/tools/logic/components/shared/IconButton";
import { ToolbarSeparator } from "@/core/editor/components/ToolbarSeparator";
import { ExpandableToolButton } from "@/tools/logic/components/shared/ExpandableToolButton";
import {
  MultiSelectIcon,
  AddIcon,
  QuickAddIcon,
  DuplicateIcon,
  DeleteIcon,
  LockIcon,
  UnlockIcon,
  // Layer order icons
  LayerOrderIcon,
  ToFrontIcon,
  ForwardIcon,
  BackwardIcon,
  ToBackIcon,
  // Alignment icons
  AlignIcon,
  AlignLeftIcon,
  AlignCenterHIcon,
  AlignRightIcon,
  AlignTopIcon,
  AlignMiddleVIcon,
  AlignBottomIcon,
  // Distribution icons
  DistributeIcon,
  DistributeHorizontalIcon,
  DistributeVerticalIcon,
  // Transform icons (rotation + group)
  TransformIcon,
  RotateLeftIcon,
  RotateRightIcon,
  GroupIcon,
  UngroupIcon,
  // Flip icons
  FlipHorizontalIcon,
  FlipVerticalIcon,
} from "@/tools/logic/components/shared/ToolbarIcons";

export interface ActionToolbarProps {
  onAddDeviceClick?: () => void;
  onQuickAddClick?: () => void;
  lastAddedDeviceType?: string | null;
}

/**
 * ActionToolbar component
 */
function ActionToolbarComponent({
  onAddDeviceClick,
  onQuickAddClick,
  lastAddedDeviceType,
}: ActionToolbarProps) {
  const { mode, touchSelectMode, setTouchSelectMode } = useSchematicMode();
  const { decorations, updateDecoration, bringDecorationToFront, sendDecorationToBack, bringDecorationForward, sendDecorationBackward, groups } = useSchematicDocument();
  const { selection } = useSchematicSelection();
  const { createGroup, ungroupSelected, rotateSelected, flipSelected, alignSelected, distributeSelected, deleteSelected, duplicateSelected } = useSchematicActions();

  // Toggle touch select mode
  const handleToggleTouchSelect = useCallback(() => {
    setTouchSelectMode(!touchSelectMode);
  }, [touchSelectMode, setTouchSelectMode]);

  // Delete handler
  const handleDelete = useCallback(() => {
    deleteSelected();
  }, [deleteSelected]);

  // Duplicate handler
  const handleDuplicate = useCallback(() => {
    duplicateSelected();
  }, [duplicateSelected]);

  // Decoration lock/unlock handler
  const handleToggleLock = useCallback(() => {
    if (selection?.type === "decoration") {
      const decoration = decorations.get(selection.decorationId);
      if (decoration) {
        updateDecoration(selection.decorationId, { locked: !decoration.locked });
      }
    }
  }, [selection, decorations, updateDecoration]);

  // Layer order handlers
  const handleToFront = useCallback(() => {
    if (selection?.type === "decoration") {
      bringDecorationToFront(selection.decorationId);
    }
  }, [selection, bringDecorationToFront]);

  const handleForward = useCallback(() => {
    if (selection?.type === "decoration") {
      bringDecorationForward(selection.decorationId);
    }
  }, [selection, bringDecorationForward]);

  const handleBackward = useCallback(() => {
    if (selection?.type === "decoration") {
      sendDecorationBackward(selection.decorationId);
    }
  }, [selection, sendDecorationBackward]);

  const handleToBack = useCallback(() => {
    if (selection?.type === "decoration") {
      sendDecorationToBack(selection.decorationId);
    }
  }, [selection, sendDecorationToBack]);

  // Alignment handlers
  const handleAlignLeft = useCallback(() => alignSelected?.("left"), [alignSelected]);
  const handleAlignCenterH = useCallback(() => alignSelected?.("center"), [alignSelected]);
  const handleAlignRight = useCallback(() => alignSelected?.("right"), [alignSelected]);
  const handleAlignTop = useCallback(() => alignSelected?.("top"), [alignSelected]);
  const handleAlignMiddleV = useCallback(() => alignSelected?.("middle"), [alignSelected]);
  const handleAlignBottom = useCallback(() => alignSelected?.("bottom"), [alignSelected]);

  // Distribution handlers
  const handleDistributeH = useCallback(() => distributeSelected?.("horizontal"), [distributeSelected]);
  const handleDistributeV = useCallback(() => distributeSelected?.("vertical"), [distributeSelected]);

  // Transform handlers (rotation + group)
  const handleRotateLeft = useCallback(() => {
    rotateSelected?.("ccw");
  }, [rotateSelected]);

  const handleRotateRight = useCallback(() => {
    rotateSelected?.("cw");
  }, [rotateSelected]);

  const handleGroup = useCallback(() => {
    createGroup?.();
  }, [createGroup]);

  const handleUngroup = useCallback(() => {
    ungroupSelected?.();
  }, [ungroupSelected]);

  // Flip handlers
  const handleFlipH = useCallback(() => {
    flipSelected?.("horizontal");
  }, [flipSelected]);

  const handleFlipV = useCallback(() => {
    flipSelected?.("vertical");
  }, [flipSelected]);

  const hasSelection = selection !== null;
  const hasDeviceSelection =
    selection?.type === "device" ||
    (selection?.type === "multi" && selection.deviceIds.length > 0);
  const hasDecorationSelection = selection?.type === "decoration";
  // Duplicate copies decorations as it copies devices; it was offered for one decoration and not for several
  const hasDecorationsAmongSeveral = selection?.type === "multi" && (selection.decorationIds?.length ?? 0) > 0;
  const selectedDecoration = hasDecorationSelection
    ? decorations.get(selection.decorationId)
    : null;
  const isDecorationLocked = selectedDecoration?.locked ?? false;

  // Check for multi-selection that can be grouped
  const hasMultiSelection =
    selection?.type === "multi" &&
    (selection.deviceIds.length + (selection.decorationIds?.length ?? 0)) >= 2;

  // Check if any selected items are in a group (for ungroup)
  const hasGroupedItems = useMemo(() => {
    if (!selection) return false;

    // Get all selected device and decoration IDs
    const selectedDeviceIds: Set<string> = new Set();
    const selectedDecorationIds: Set<string> = new Set();

    if (selection.type === "device") {
      selectedDeviceIds.add(selection.deviceId);
    } else if (selection.type === "decoration") {
      selectedDecorationIds.add(selection.decorationId);
    } else if (selection.type === "multi") {
      selection.deviceIds.forEach((id) => selectedDeviceIds.add(id));
      selection.decorationIds?.forEach((id) => selectedDecorationIds.add(id));
    }

    // Check if any group contains any of the selected items
    for (const group of groups.values()) {
      for (const deviceId of group.deviceIds) {
        if (selectedDeviceIds.has(deviceId)) return true;
      }
      for (const decorationId of group.decorationIds) {
        if (selectedDecorationIds.has(decorationId)) return true;
      }
    }

    return false;
  }, [selection, groups]);

  // Check if devices or decorations are selected for rotation/flip
  const hasSelectionForTransform =
    hasDeviceSelection ||
    hasDecorationSelection ||
    (selection?.type === "multi" &&
      (selection.deviceIds.length > 0 || (selection.decorationIds?.length ?? 0) > 0));

  // Check for 3+ items for distribution
  const hasThreeOrMoreSelected =
    selection?.type === "multi" &&
    (selection.deviceIds.length + (selection.decorationIds?.length ?? 0)) >= 3;


  // Layer order options
  const layerOrderOptions = useMemo(() => [
    { id: "toFront", icon: <ToFrontIcon />, label: "To Front", onClick: handleToFront, disabled: !hasDecorationSelection },
    { id: "forward", icon: <ForwardIcon />, label: "Forward", onClick: handleForward, disabled: !hasDecorationSelection },
    { id: "backward", icon: <BackwardIcon />, label: "Backward", onClick: handleBackward, disabled: !hasDecorationSelection },
    { id: "toBack", icon: <ToBackIcon />, label: "To Back", onClick: handleToBack, disabled: !hasDecorationSelection },
  ], [handleToFront, handleForward, handleBackward, handleToBack, hasDecorationSelection]);

  // Alignment options
  const alignOptions = useMemo(() => [
    { id: "left", icon: <AlignLeftIcon />, label: "Align Left", onClick: handleAlignLeft, disabled: !hasMultiSelection },
    { id: "centerH", icon: <AlignCenterHIcon />, label: "Align Center", onClick: handleAlignCenterH, disabled: !hasMultiSelection },
    { id: "right", icon: <AlignRightIcon />, label: "Align Right", onClick: handleAlignRight, disabled: !hasMultiSelection },
    { id: "top", icon: <AlignTopIcon />, label: "Align Top", onClick: handleAlignTop, disabled: !hasMultiSelection },
    { id: "middleV", icon: <AlignMiddleVIcon />, label: "Align Middle", onClick: handleAlignMiddleV, disabled: !hasMultiSelection },
    { id: "bottom", icon: <AlignBottomIcon />, label: "Align Bottom", onClick: handleAlignBottom, disabled: !hasMultiSelection },
  ], [handleAlignLeft, handleAlignCenterH, handleAlignRight, handleAlignTop, handleAlignMiddleV, handleAlignBottom, hasMultiSelection]);

  // Distribution options
  const distributeOptions = useMemo(() => [
    { id: "horizontal", icon: <DistributeHorizontalIcon />, label: "Distribute Horizontally", onClick: handleDistributeH, disabled: !hasThreeOrMoreSelected },
    { id: "vertical", icon: <DistributeVerticalIcon />, label: "Distribute Vertically", onClick: handleDistributeV, disabled: !hasThreeOrMoreSelected },
  ], [handleDistributeH, handleDistributeV, hasThreeOrMoreSelected]);

  // Transform options (rotation + flip) - applies to both devices and decorations
  const transformOptions = useMemo(() => [
    { id: "rotateLeft", icon: <RotateLeftIcon />, label: "Rotate Left 90°", onClick: handleRotateLeft, disabled: !hasSelectionForTransform },
    { id: "rotateRight", icon: <RotateRightIcon />, label: "Rotate Right 90°", onClick: handleRotateRight, disabled: !hasSelectionForTransform },
    { id: "flipH", icon: <FlipHorizontalIcon />, label: "Flip Horizontal", onClick: handleFlipH, disabled: !hasSelectionForTransform },
    { id: "flipV", icon: <FlipVerticalIcon />, label: "Flip Vertical", onClick: handleFlipV, disabled: !hasSelectionForTransform },
  ], [handleRotateLeft, handleRotateRight, handleFlipH, handleFlipV, hasSelectionForTransform]);


  // Only show in edit mode. Decided after every hook above so the hook order is the
  // same in every render.
  if (mode !== "edit") {
    return <div style={{ display: "none" }} />;
  }

  return (
    <div style={toolbarStyles.container}>
      {/* Multi-select toggle (touch-friendly) */}
      <IconButton
        tooltip="Multi-Select"
        onClick={handleToggleTouchSelect}
        isActive={touchSelectMode}
        tooltipPosition="left"
      >
        <MultiSelectIcon />
      </IconButton>

      <ToolbarSeparator orientation="vertical" />

      {/* Add / Quick Add / Duplicate / Delete */}
      <IconButton tooltip="Add Device" onClick={onAddDeviceClick} tooltipPosition="left">
        <AddIcon />
      </IconButton>
      <IconButton
        tooltip={lastAddedDeviceType ? `Quick Add (${lastAddedDeviceType})` : "Quick Add"}
        onClick={onQuickAddClick}
        disabled={!lastAddedDeviceType}
        tooltipPosition="left"
      >
        <QuickAddIcon />
      </IconButton>
      <IconButton
        tooltip="Duplicate"
        onClick={handleDuplicate}
        disabled={!hasDeviceSelection && !hasDecorationSelection && !hasDecorationsAmongSeveral}
        tooltipPosition="left"
      >
        <DuplicateIcon />
      </IconButton>
      <IconButton
        tooltip="Delete"
        onClick={handleDelete}
        disabled={!hasSelection}
        destructive
        tooltipPosition="left"
      >
        <DeleteIcon />
      </IconButton>

      <ToolbarSeparator orientation="vertical" />

      {/* Transform - Rotation & Flip (expandable) */}
      <ExpandableToolButton
        icon={<TransformIcon />}
        tooltip="Transform"
        options={transformOptions}
        tooltipPosition="left"
      />

      {/* Lock/Unlock */}
      <IconButton
        tooltip={isDecorationLocked ? "Unlock" : "Lock"}
        onClick={handleToggleLock}
        disabled={!hasDecorationSelection}
        isActive={isDecorationLocked}
        tooltipPosition="left"
      >
        {isDecorationLocked ? <LockIcon /> : <UnlockIcon />}
      </IconButton>

      {/* Group/Ungroup - show Ungroup if any selected items are grouped, otherwise Group */}
      {hasGroupedItems ? (
        <IconButton
          tooltip="Ungroup"
          onClick={handleUngroup}
          tooltipPosition="left"
        >
          <UngroupIcon />
        </IconButton>
      ) : (
        <IconButton
          tooltip="Group"
          onClick={handleGroup}
          disabled={!hasMultiSelection}
          tooltipPosition="left"
        >
          <GroupIcon />
        </IconButton>
      )}

      <ToolbarSeparator orientation="vertical" />

      {/* Layer Order (expandable) */}
      <ExpandableToolButton
        icon={<LayerOrderIcon />}
        tooltip="Layer Order"
        options={layerOrderOptions}
        tooltipPosition="left"
      />

      {/* Alignment (expandable) */}
      <ExpandableToolButton
        icon={<AlignIcon />}
        tooltip="Alignment"
        options={alignOptions}
        tooltipPosition="left"
      />

      {/* Distribution (expandable) */}
      <ExpandableToolButton
        icon={<DistributeIcon />}
        tooltip="Distribution"
        options={distributeOptions}
        tooltipPosition="left"
      />
    </div>
  );
}

/** Toolbar styles */
const toolbarStyles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
    padding: 8,
    backgroundColor: "var(--surface-secondary)",
    borderLeft: "1px solid var(--border-default)",
    flexShrink: 0,
    // A window too short for the rail scrolls it. The row it stands in hides
    // what does not fit, and the last actions, which have no shortcut, were
    // below the fold with no way to them. No scrollbar is drawn: it would
    // take its width from a rail that is one button wide.
    overflowY: "auto" as const,
    overflowX: "hidden" as const,
    minHeight: 0,
    scrollbarWidth: "none" as const,
  },
};

export const ActionToolbar = memo(ActionToolbarComponent);
ActionToolbar.displayName = "ActionToolbar";
