"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { useToolEditorReturn } from "@/core/hooks/useToolContext";
import { PageLayout } from "@/layout/PageLayout";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { IMPORT_HUB_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { CHARACTER_EDITOR_PATH } from "@/tools/character-editor/lib/library/setActions";

interface ImportOption {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  color: "cyan" | "pink" | "amber" | "violet";
}

const IMPORT_OPTIONS: ImportOption[] = [
  {
    title: "Binary ROM File",
    description: "Import from a raw binary character ROM dump file.",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
    ),
    href: `${CHARACTER_EDITOR_PATH}/import/binary`,
    color: "cyan",
  },
  {
    title: "Image Grid",
    description: "Extract characters from a PNG image with a character grid.",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
    ),
    href: `${CHARACTER_EDITOR_PATH}/import/image`,
    color: "pink",
  },
  {
    title: "Font File",
    description: "Rasterize characters from TTF, OTF, or WOFF font files.",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M12 6v14" />
      </svg>
    ),
    href: `${CHARACTER_EDITOR_PATH}/import/font`,
    color: "amber",
  },
  {
    title: "BDF Font",
    description: "Import from X11 Bitmap Distribution Format font files.",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 5h16M4 9h12M4 13h8M4 17h4" />
      </svg>
    ),
    href: `${CHARACTER_EDITOR_PATH}/import/bdf`,
    color: "amber",
  },
  {
    title: "PSF Font",
    description: "Import from Linux PC Screen Font files (PSF1/PSF2).",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
        />
      </svg>
    ),
    href: `${CHARACTER_EDITOR_PATH}/import/psf`,
    color: "cyan",
  },
  {
    title: "Code / Text",
    description: "Paste byte arrays from C, JavaScript, or Assembly code.",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
        />
      </svg>
    ),
    href: `${CHARACTER_EDITOR_PATH}/import/text`,
    color: "violet",
  },
];

const colorClasses = {
  cyan: {
    border: "hover:border-retro-cyan",
    bg: "hover:bg-retro-cyan/5",
    icon: "text-retro-cyan",
    iconBg: "bg-retro-cyan/20",
  },
  pink: {
    border: "hover:border-retro-pink",
    bg: "hover:bg-retro-pink/5",
    icon: "text-retro-pink",
    iconBg: "bg-retro-pink/20",
  },
  amber: {
    border: "hover:border-retro-amber",
    bg: "hover:bg-retro-amber/5",
    icon: "text-retro-amber",
    iconBg: "bg-retro-amber/20",
  },
  violet: {
    border: "hover:border-retro-violet",
    bg: "hover:bg-retro-violet/5",
    icon: "text-retro-violet",
    iconBg: "bg-retro-violet/20",
  },
};

/**
 * Import Hub - Selection page for choosing import type
 */
export function Page() {
  const { backUrl, backLabel, buildEditorReturnParams } = useToolEditorReturn();
  const editorParams = buildEditorReturnParams();
  const router = useRouter();
  useAgentTools(IMPORT_HUB_SPECS, { charrom_go_to: charromGoToBinding(router.push) });

  return (
    <PageLayout
      title="Import Character Set"
      titleColor="amber"
      description="Choose how you want to import your character set"
      backUrl={backUrl}
      backText={backLabel}
    >
      {/* Import options grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
        {IMPORT_OPTIONS.map((option) => {
          const colors = colorClasses[option.color];
          return (
            <Link
              key={option.href}
              href={editorParams ? `${option.href}?${editorParams}` : option.href}
              className={`
                    card-retro p-6 transition-all group
                    border border-retro-grid/50
                    ${colors.border} ${colors.bg}
                  `}
            >
              <div
                className={`
                    w-14 h-14 rounded-lg flex items-center justify-center mb-4
                    ${colors.iconBg}
                  `}
              >
                <span className={colors.icon}>{option.icon}</span>
              </div>
              <h2 className="text-lg font-medium text-gray-200 mb-2 group-hover:text-white transition-colors">
                {option.title}
              </h2>
              <p className="text-sm text-gray-400 group-hover:text-gray-400 transition-colors">{option.description}</p>
              <div className="mt-4 flex items-center text-sm text-gray-600 group-hover:text-gray-400 transition-colors">
                <span>Get started</span>
                <svg
                  className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </Link>
          );
        })}
      </div>
    </PageLayout>
  );
}
