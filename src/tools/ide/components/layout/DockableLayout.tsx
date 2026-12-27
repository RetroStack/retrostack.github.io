"use client";

import { useCallback, useEffect, useMemo } from "react";
import { Layout, TabNode, TabSetNode, BorderNode, ITabSetRenderValues, Actions } from "flexlayout-react";
import dynamic from "next/dynamic";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { PANEL_IDS, DEBUG_PANEL_IDS } from "@/tools/ide/lib/default-layout";
import { resolvePanel } from "@/tools/ide/components/emulator/panel-registry";
import DebugControlButtons from "@/tools/ide/components/ui/DebugControlButtons";
import SmallScreenDock from "@/tools/ide/components/layout/SmallScreenDock";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";
import { useDebugPanelInFront } from "@/tools/ide/components/layout/useDebugPanelInFront";
import AssembleButton from "@/tools/ide/components/ui/AssembleButton";
import EmulatorControls from "@/tools/ide/components/ui/EmulatorControls";
import ProblemsPanel from "@/tools/ide/components/ui/ProblemsPanel";
import EmulatorPanel from "@/tools/ide/components/emulator/EmulatorPanel";
import ConfigPanel from "@/tools/ide/components/ui/ConfigPanel";
import RegisterPanel from "@/tools/ide/components/debugger/RegisterPanel";
import DisassemblyPanel from "@/tools/ide/components/debugger/DisassemblyPanel";
import StackPanel from "@/tools/ide/components/debugger/StackPanel";
import BreakpointsPanel from "@/tools/ide/components/debugger/BreakpointsPanel";
import MemoryPanel from "@/tools/ide/components/debugger/MemoryPanel";
import ExecutionLogPanel from "@/tools/ide/components/debugger/ExecutionLogPanel";
import CassetteDeckPanel from "@/tools/ide/components/emulator/CassetteDeckPanel";
import FloppyDrivePanel from "@/tools/ide/components/emulator/FloppyDrivePanel";
import TerminalPanel from "@/tools/ide/components/emulator/TerminalPanel";
import BasicDebugPanel from "@/tools/ide/components/debugger/BasicDebugPanel";
import BasicVariablesPanel from "@/tools/ide/components/debugger/BasicVariablesPanel";
import BasicOutputPanel from "@/tools/ide/components/ui/BasicOutputPanel";
import WatchPanel from "@/tools/ide/components/debugger/WatchPanel";
import ProfilerPanel from "@/tools/ide/components/debugger/ProfilerPanel";
import ProjectTree from "@/tools/ide/components/ui/ProjectTree";
import CallStackPanel from "@/tools/ide/components/debugger/CallStackPanel";
import InstructionExplorer from "@/tools/ide/components/ui/InstructionExplorer";
import KeyboardMapPanel from "@/tools/ide/components/emulator/KeyboardMapPanel";
import TutorialPanel from "@/tools/ide/components/ui/TutorialPanel";
import BusTracerPanel from "@/tools/ide/components/debugger/BusTracerPanel";
import InterruptTimelinePanel from "@/tools/ide/components/debugger/InterruptTimelinePanel";
import { PanelBoundary } from "@/tools/ide/components/ui/PanelBoundary";
import { MachineProvider, useMachineContext } from "./machine-context";
import { hydrateLayoutStore } from "@/tools/ide/store/layout-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

// Read the saved layout out of localStorage. This module is only ever evaluated in the
// browser (see the ssr:false dynamic import at the bottom), which is why the store itself
// no longer does it at ITS module scope — importing the store used to touch localStorage,
// so no test could reset it without first deciding what the browser had stored.
hydrateLayoutStore();

/** Panels that need machine props read them from context, so the factory below can be
 *  memoised with an empty dependency list without freezing them on stale props. */
function EmulatorPanelFromContext() {
  const { machineId, machineConfig, charRomOverride, lowercaseMod } = useMachineContext();
  return (
    <EmulatorPanel
      machineId={machineId}
      machineConfig={machineConfig}
      charRomOverride={charRomOverride}
      lowercaseMod={lowercaseMod}
    />
  );
}

function KeyboardMapPanelFromContext() {
  return <KeyboardMapPanel machineConfig={useMachineContext().machineConfig} />;
}

function ConfigPanelFromContext() {
  const {
    machineConfig, onConfigRomChange, lowercaseMod, onLowercaseModChange,
  } = useMachineContext();
  return (
    <ConfigPanel
      config={machineConfig}
      onRomChange={onConfigRomChange}
      lowercaseMod={lowercaseMod}
      onLowercaseModChange={onLowercaseModChange}
    />
  );
}

const MonacoEditor = dynamic(() => import("@/tools/ide/components/editor/MonacoEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-retro-navy/50 text-text-muted">
      Loading editor...
    </div>
  ),
});

interface DockableLayoutProps {
  machineId: string;
  machineConfig: MachineConfig | null;
  charRomOverride: Uint8Array | null;
  lowercaseMod: boolean;
  onConfigRomChange: (componentId: string, data: Uint8Array) => void;
  onLowercaseModChange: (v: boolean) => void;
}

function DockableLayoutInner(props: DockableLayoutProps) {
  const { model, saveLayout } = useLayoutStore();
  const fileName = useEditorStore((s) => s.fileName);
  const dirty = useEditorStore((s) => s.dirty);
  const editorMode = useEditorStore((s) => s.editorMode);

  useEffect(() => {
    const baseTitle = editorMode === "basic" ? "BASIC" : (fileName || "Assembly");
    const title = baseTitle + (dirty ? " *" : "");
    try {
      model.doAction(Actions.renameTab(PANEL_IDS.EDITOR, title));
    } catch {
      // Tab may not exist if editor panel is hidden
    }
  }, [fileName, dirty, editorMode, model]);

  /**
   * Render one panel by its id.
   *
   * Split out of the flexlayout factory so the small-screen layout can use the
   * same twenty-eight cases. Keyed by the id rather than by a `TabNode`, which
   * is all the factory ever read from the node.
   */
  const renderPanel = useCallback(
    (component: string | undefined) => {
      let panel: React.ReactNode;
      switch (component) {
        case PANEL_IDS.EDITOR:
          panel = (
            <div className="h-full">
              <MonacoEditor />
            </div>
          );
          break;
        case PANEL_IDS.PROBLEMS:
          panel = <ProblemsPanel />;
          break;
        case PANEL_IDS.EMULATOR_DISPLAY:
          panel = <EmulatorPanelFromContext />;
          break;
        case PANEL_IDS.CONFIG_PANEL:
          panel = <ConfigPanelFromContext />;
          break;
        case PANEL_IDS.REGISTERS:
          panel = (
            <div className="h-full overflow-auto">
              <RegisterPanel />
            </div>
          );
          break;
        case PANEL_IDS.DISASSEMBLY:
          panel = (
            <div className="h-full overflow-hidden">
              <DisassemblyPanel />
            </div>
          );
          break;
        case PANEL_IDS.STACK:
          panel = (
            <div className="h-full overflow-hidden">
              <StackPanel />
            </div>
          );
          break;
        case PANEL_IDS.BREAKPOINTS:
          panel = (
            <div className="h-full overflow-auto">
              <BreakpointsPanel />
            </div>
          );
          break;
        case PANEL_IDS.MEMORY:
          panel = (
            <div className="h-full overflow-hidden">
              <MemoryPanel />
            </div>
          );
          break;
        case PANEL_IDS.EXECUTION_LOG:
          panel = (
            <div className="h-full overflow-hidden">
              <ExecutionLogPanel />
            </div>
          );
          break;
        case PANEL_IDS.CASSETTE_DECK:
          panel = <CassetteDeckPanel />;
          break;
        case PANEL_IDS.FLOPPY_DRIVES:
          panel = <FloppyDrivePanel />;
          break;
        case PANEL_IDS.TERMINAL:
          panel = <TerminalPanel />;
          break;
        case PANEL_IDS.BASIC_DEBUG:
          panel = (
            <div className="h-full overflow-hidden">
              <BasicDebugPanel />
            </div>
          );
          break;
        case PANEL_IDS.BASIC_VARS:
          panel = (
            <div className="h-full overflow-hidden">
              <BasicVariablesPanel />
            </div>
          );
          break;
        case PANEL_IDS.BASIC_OUTPUT:
          panel = <BasicOutputPanel />;
          break;
        case PANEL_IDS.WATCH:
          panel = (
            <div className="h-full overflow-hidden">
              <WatchPanel />
            </div>
          );
          break;
        case PANEL_IDS.PROFILER:
          panel = (
            <div className="h-full overflow-hidden">
              <ProfilerPanel />
            </div>
          );
          break;
        case PANEL_IDS.PROJECT_TREE:
          panel = <ProjectTree />;
          break;
        case PANEL_IDS.CALL_STACK:
          panel = (
            <div className="h-full overflow-hidden">
              <CallStackPanel />
            </div>
          );
          break;
        case PANEL_IDS.INSTRUCTION_EXPLORER:
          panel = <InstructionExplorer />;
          break;
        case PANEL_IDS.KEYBOARD_MAP:
          panel = <KeyboardMapPanelFromContext />;
          break;
        case PANEL_IDS.TUTORIALS:
          panel = <TutorialPanel />;
          break;
        case PANEL_IDS.BUS_TRACER:
          panel = <BusTracerPanel />;
          break;
        case PANEL_IDS.INTERRUPT_TIMELINE:
          panel = <InterruptTimelinePanel />;
          break;
        default: {
          // Anything outside PANEL_IDS is a panel a UI plugin registered, e.g. a peripheral's
          const PanelComp = component ? resolvePanel(component) : undefined;
          if (PanelComp) panel = <PanelComp />;
          else return <div className="p-2 text-text-muted">Unknown panel: {component}</div>;
        }
      }
      return <PanelBoundary>{panel}</PanelBoundary>;
    },
    []
  );

  const factory = useCallback((node: TabNode) => renderPanel(node.getComponent()), [renderPanel]);

  // onAction is an interceptor: flexlayout dispatches whatever it returns. This applied the
  // action itself and then returned doAction()'s result — a Node for the actions that
  // create one — which flexlayout then tried to dispatch as if it were an Action. Saving
  // belongs in onModelChange, which runs after the model has actually been updated; doing
  // it inside onAction persisted the layout one action behind.
  const handleModelChange = useCallback(() => saveLayout(), [saveLayout]);

  const onRenderTabSet = useCallback(
    (node: TabSetNode | BorderNode, renderValues: ITabSetRenderValues) => {
      if (node instanceof TabSetNode) {
        const children = node.getChildren();
        const hasDebugPanel = children.some((c) =>
          (DEBUG_PANEL_IDS as readonly string[]).includes(c.getId())
        );
        if (hasDebugPanel) {
          renderValues.buttons.push(<DebugControlButtons key="debug-controls" />);
        }
        const hasEditor = children.some((c) => c.getId() === PANEL_IDS.EDITOR);
        if (hasEditor) {
          renderValues.buttons.push(<AssembleButton key="assemble" />);
        }
        const hasEmulator = children.some((c) => c.getId() === PANEL_IDS.EMULATOR_DISPLAY);
        if (hasEmulator) {
          renderValues.buttons.push(<EmulatorControls key="emulator-controls" />);
        }
      }
    },
    []
  );

  const machineContext = useMemo(
    () => ({
      machineId: props.machineId,
      machineConfig: props.machineConfig,
      charRomOverride: props.charRomOverride,
      lowercaseMod: props.lowercaseMod,
      onConfigRomChange: props.onConfigRomChange,
      onLowercaseModChange: props.onLowercaseModChange,
    }),
    [
      props.machineId, props.machineConfig, props.charRomOverride, props.lowercaseMod,
      props.onConfigRomChange, props.onLowercaseModChange,
    ],
  );

  /*
   * Below `lg` the dock is replaced rather than restyled.
   *
   * flexlayout divides the width between everything that is open, and the
   * default layout opens fourteen panels: at 390px the editor came out 133px
   * wide with 6 of the 14 tabs off the right edge, and at 820px 284px with 3.
   * No amount of styling makes fourteen columns fit a phone.
   */
  const isSmallScreen = useIsSmallScreen();
  // The small-screen strip keeps a selection of its own, and tells the debugger itself.
  useDebugPanelInFront(model, !isSmallScreen);

  return (
    <MachineProvider value={machineContext}>
      {isSmallScreen ? (
        <SmallScreenDock model={model} renderPanel={renderPanel} />
      ) : (
        <Layout
          model={model}
          factory={factory}
          onModelChange={handleModelChange}
          onRenderTabSet={onRenderTabSet}
        />
      )}
    </MachineProvider>
  );
}

// Dynamic import with ssr: false since flexlayout reads localStorage
const DockableLayout = dynamic(
  () => Promise.resolve(DockableLayoutInner),
  { ssr: false }
);

export default DockableLayout;
