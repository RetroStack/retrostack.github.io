/**
 * Component Showcase View
 *
 * Client component displaying all reusable UI components with interactive examples.
 *
 * @module app/dev/component-showcase/ComponentShowcaseView
 */
"use client";

import { useState } from "react";
import Link from "next/link";
import { NeonText } from "@/components/effects/NeonText";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { MultiSelectDropdown } from "@/components/ui/MultiSelectDropdown";
import { TagInput } from "@/components/ui/TagInput";
import { Tooltip, TooltipButton } from "@/components/ui/Tooltip";
import { TabbedPanel, TabDefinition } from "@/components/ui/TabbedPanel";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GearIcon } from "@/components/ui/icons/UIIcons";

/**
 * Component section wrapper
 */
function ComponentSection({
  title,
  description,
  importPath,
  children,
}: {
  title: string;
  description: string;
  importPath: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-12">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-retro-pink mb-1">{title}</h2>
        <p className="text-sm text-gray-400">{description}</p>
        <p className="text-xs text-gray-500 mt-1">
          Import from: <code className="text-retro-cyan">@/components/ui/{importPath}</code>
        </p>
      </div>
      <div className="p-6 rounded-lg bg-retro-navy/30 border border-retro-grid/30">
        {children}
      </div>
    </section>
  );
}

/**
 * Component Showcase View
 */
export function ComponentShowcaseView() {
  // State for interactive demos
  const [toggleValue, setToggleValue] = useState(false);
  const [toggleDisabled, setToggleDisabled] = useState(true);
  const [singleSelectValue, setSingleSelectValue] = useState("option1");
  const [multiSelectValues, setMultiSelectValues] = useState<string[]>(["option1"]);
  const [tags, setTags] = useState<string[]>(["React", "TypeScript"]);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("tab1");

  const dropdownOptions = [
    { value: "option1", label: "Option 1" },
    { value: "option2", label: "Option 2" },
    { value: "option3", label: "Option 3" },
    { value: "option4", label: "Option 4" },
  ];

  const tabDefinitions: TabDefinition[] = [
    { id: "tab1", label: "First Tab", content: <div className="p-4 text-gray-300">Content for the first tab</div> },
    { id: "tab2", label: "Second Tab", content: <div className="p-4 text-gray-300">Content for the second tab</div> },
    { id: "tab3", label: "Third Tab", content: <div className="p-4 text-gray-300">Content for the third tab</div>, disabled: true },
  ];

  return (
    <div className="min-h-screen bg-retro-dark">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <NeonText as="h1" color="cyan" className="text-3xl font-bold mb-2">
            Component Showcase
          </NeonText>
          <p className="text-gray-400 mb-4">
            Browse and interact with all reusable UI components in the RetroStack design system.
          </p>
          <Link
            href="/dev/icon-showcase"
            className="text-sm text-retro-cyan hover:text-retro-cyan/80 transition-colors"
          >
            View Icon Showcase &rarr;
          </Link>
        </div>

        {/* Button Component */}
        <ComponentSection
          title="Button"
          description="Primary action button with neon glow effects. Supports multiple variants and sizes."
          importPath="Button"
        >
          <div className="space-y-6">
            {/* Variants */}
            <div>
              <h3 className="text-sm text-gray-400 mb-3">Variants</h3>
              <div className="flex flex-wrap gap-3">
                <Button variant="pink">Pink</Button>
                <Button variant="cyan">Cyan</Button>
                <Button variant="violet">Violet</Button>
                <Button variant="amber">Amber</Button>
                <Button variant="ghost">Ghost</Button>
              </div>
            </div>
            {/* Sizes */}
            <div>
              <h3 className="text-sm text-gray-400 mb-3">Sizes</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </div>
            </div>
          </div>
        </ComponentSection>

        {/* Card Component */}
        <ComponentSection
          title="Card"
          description="Retro-styled card with glassmorphism effect and optional hover glow."
          importPath="Card"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card hover={true}>
              <CardHeader>
                <CardTitle>Card with Hover</CardTitle>
              </CardHeader>
              <CardContent>
                This card has hover glow enabled (default).
              </CardContent>
            </Card>
            <Card hover={false}>
              <CardHeader>
                <CardTitle>Card without Hover</CardTitle>
              </CardHeader>
              <CardContent>
                This card has hover glow disabled.
              </CardContent>
            </Card>
          </div>
        </ComponentSection>

        {/* ToggleSwitch Component */}
        <ComponentSection
          title="ToggleSwitch"
          description="iOS-style toggle switch. Pink when on, purple when off."
          importPath="ToggleSwitch"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <ToggleSwitch
                checked={toggleValue}
                onChange={setToggleValue}
                aria-label="Demo toggle"
              />
              <span className="text-sm text-gray-300">
                {toggleValue ? "On" : "Off"}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <ToggleSwitch
                checked={toggleDisabled}
                onChange={setToggleDisabled}
                disabled
                aria-label="Disabled toggle"
              />
              <span className="text-sm text-gray-500">Disabled</span>
            </div>
          </div>
        </ComponentSection>

        {/* SingleSelectDropdown Component */}
        <ComponentSection
          title="SingleSelectDropdown"
          description="Single-select dropdown with search filtering. Use instead of native select elements."
          importPath="SingleSelectDropdown"
        >
          <div className="max-w-xs">
            <SingleSelectDropdown
              options={dropdownOptions}
              value={singleSelectValue}
              onChange={setSingleSelectValue}
              ariaLabel="Single select demo"
            />
            <p className="mt-2 text-xs text-gray-500">
              Selected: {singleSelectValue}
            </p>
          </div>
        </ComponentSection>

        {/* MultiSelectDropdown Component */}
        <ComponentSection
          title="MultiSelectDropdown"
          description="Multi-select dropdown with search filtering and chip display."
          importPath="MultiSelectDropdown"
        >
          <div className="max-w-xs">
            <MultiSelectDropdown
              label="Options"
              options={dropdownOptions}
              selected={multiSelectValues}
              onChange={setMultiSelectValues}
              placeholder="Select options..."
            />
            <p className="mt-2 text-xs text-gray-500">
              Selected: {multiSelectValues.join(", ") || "none"}
            </p>
          </div>
        </ComponentSection>

        {/* TagInput Component */}
        <ComponentSection
          title="TagInput"
          description="Tag input that converts text to badges on comma/Enter. Tags turn red on hover."
          importPath="TagInput"
        >
          <div className="max-w-md">
            <TagInput
              tags={tags}
              onTagsChange={setTags}
              placeholder="Add tags..."
              maxTags={5}
            />
            <p className="mt-2 text-xs text-gray-500">
              Press comma or Enter to add. Click tag to remove.
            </p>
          </div>
        </ComponentSection>

        {/* Tooltip Component */}
        <ComponentSection
          title="Tooltip"
          description="Hover/focus tooltips with smart positioning and keyboard shortcut display."
          importPath="Tooltip"
        >
          <div className="flex flex-wrap gap-4">
            <Tooltip content="This is a top tooltip" position="top">
              <Button variant="ghost">Hover me (top)</Button>
            </Tooltip>
            <Tooltip content="This is a bottom tooltip" position="bottom">
              <Button variant="ghost">Hover me (bottom)</Button>
            </Tooltip>
            <Tooltip content="With shortcut" shortcut="Ctrl+S" position="top">
              <Button variant="ghost">With shortcut</Button>
            </Tooltip>
            <TooltipButton
              tooltip="Settings"
              shortcut="Ctrl+,"
              className="p-2 text-gray-400 hover:text-white transition-colors"
            >
              <GearIcon className="w-5 h-5" />
            </TooltipButton>
          </div>
        </ComponentSection>

        {/* TabbedPanel Component */}
        <ComponentSection
          title="TabbedPanel"
          description="Tabbed interface with keyboard navigation (arrow keys, Home/End) and ARIA support."
          importPath="TabbedPanel"
        >
          <div className="bg-retro-dark rounded-lg overflow-hidden">
            <TabbedPanel
              tabs={tabDefinitions}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
          </div>
        </ComponentSection>

        {/* Modal Component */}
        <ComponentSection
          title="Modal"
          description="Modal dialog with backdrop, keyboard handling (Escape/Enter), and sizing options."
          importPath="Modal"
        >
          <div className="flex gap-4">
            <Button variant="cyan" onClick={() => setModalOpen(true)}>
              Open Modal
            </Button>
          </div>
          <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} size="sm">
            <ModalHeader onClose={() => setModalOpen(false)} showCloseButton>
              <h2 className="text-lg font-medium text-white">Modal Title</h2>
            </ModalHeader>
            <ModalContent>
              <p className="text-gray-300">
                This is an example modal with header, content, and actions.
              </p>
            </ModalContent>
            <ModalActions
              onCancel={() => setModalOpen(false)}
              onConfirm={() => setModalOpen(false)}
              cancelLabel="Cancel"
              confirmLabel="Confirm"
            />
          </Modal>
        </ComponentSection>

        {/* ConfirmDialog Component */}
        <ComponentSection
          title="ConfirmDialog"
          description="Confirmation dialog for destructive or important actions."
          importPath="ConfirmDialog"
        >
          <div className="flex gap-4">
            <Button variant="pink" onClick={() => setConfirmDialogOpen(true)}>
              Open Confirm Dialog
            </Button>
          </div>
          <ConfirmDialog
            isOpen={confirmDialogOpen}
            onCancel={() => setConfirmDialogOpen(false)}
            onConfirm={() => setConfirmDialogOpen(false)}
            title="Confirm Action"
            message="Are you sure you want to proceed with this action?"
            confirmLabel="Yes, proceed"
            cancelLabel="Cancel"
          />
        </ComponentSection>

        {/* NeonText Effect */}
        <ComponentSection
          title="NeonText"
          description="Text with neon glow effect. Used for page titles following the color hierarchy."
          importPath="../effects/NeonText"
        >
          <div className="space-y-4">
            <div>
              <NeonText as="h2" color="pink" className="text-2xl font-bold">
                Pink - Root Level Pages
              </NeonText>
            </div>
            <div>
              <NeonText as="h2" color="cyan" className="text-2xl font-bold">
                Cyan - Tool Library Pages
              </NeonText>
            </div>
            <div>
              <NeonText as="h2" color="amber" className="text-2xl font-bold">
                Amber - Sub-Pages
              </NeonText>
            </div>
          </div>
        </ComponentSection>

        {/* Usage guide */}
        <div className="mt-12 p-6 rounded-lg bg-retro-navy/30 border border-retro-grid/30">
          <h2 className="text-lg font-semibold text-retro-pink mb-4">Component Guidelines</h2>
          <div className="space-y-4 text-sm text-gray-300">
            <div>
              <h3 className="text-retro-cyan font-medium mb-2">Form Inputs</h3>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Use <code className="text-retro-amber">ToggleSwitch</code> instead of checkboxes</li>
                <li>Use <code className="text-retro-amber">SingleSelectDropdown</code> or <code className="text-retro-amber">MultiSelectDropdown</code> instead of native selects</li>
                <li>Use <code className="text-retro-amber">TagInput</code> for comma-separated values</li>
              </ul>
            </div>
            <div>
              <h3 className="text-retro-cyan font-medium mb-2">Feedback &amp; Overlays</h3>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Use <code className="text-retro-amber">Modal</code> for complex dialogs with forms</li>
                <li>Use <code className="text-retro-amber">ConfirmDialog</code> for simple confirmation prompts</li>
                <li>Use <code className="text-retro-amber">Tooltip</code> for hover information</li>
                <li>Use <code className="text-retro-amber">useToast</code> hook for notifications</li>
              </ul>
            </div>
            <div>
              <h3 className="text-retro-cyan font-medium mb-2">More Components</h3>
              <p className="text-gray-400">
                See also: <code className="text-retro-amber">BottomSheet</code>, <code className="text-retro-amber">OverflowMenu</code>, <code className="text-retro-amber">ResponsiveToolbar</code>, <code className="text-retro-amber">SelectionModeBar</code>, <code className="text-retro-amber">ErrorBoundary</code>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
