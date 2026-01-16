"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { NeonText } from "@/components/effects/NeonText";
import { useToast } from "@/hooks/useToast";
import { MAX_FILE_SIZE } from "@/lib/binary-editor/storage/keys";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";
import { readFileAsBytes } from "@/lib/binary-editor/utils/conversion";

/**
 * Landing page for the Binary ROM Editor
 * Allows users to open a file or start fresh
 */
export function BinaryEditorLanding() {
  const router = useRouter();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileSelect = useCallback(
    async (file: File) => {
      // Validate file size
      if (file.size > MAX_FILE_SIZE) {
        showToast(
          `File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`,
          "error"
        );
        return;
      }

      setIsLoading(true);

      try {
        const bytes = await readFileAsBytes(file);

        // Store file data in sessionStorage for the editor page to pick up
        // We use Base64 encoding for the binary data
        const base64 = btoa(
          String.fromCharCode.apply(null, Array.from(bytes))
        );
        sessionStorage.setItem("binary-editor-pending-file", base64);
        sessionStorage.setItem("binary-editor-pending-filename", file.name);

        // Navigate to editor
        router.push("/tools/binary-rom-editor/edit");
      } catch (error) {
        console.error("Failed to read file:", error);
        showToast("Failed to read file. Please try again.", "error");
      } finally {
        setIsLoading(false);
      }
    },
    [router, showToast]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleOpenClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="min-h-screen bg-retro-dark flex flex-col">
      <Header />

      <main className="flex-1 flex flex-col">
        <Container className="flex-1 py-8 lg:py-12">
          {/* Header */}
          <div className="text-center mb-8 lg:mb-12">
            <Link
              href="/tools"
              className="inline-flex items-center gap-2 text-retro-cyan hover:text-retro-pink transition-colors mb-4"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back to Tools
            </Link>

            <h1 className="text-3xl lg:text-4xl font-bold mb-4">
              <NeonText color="cyan">Binary ROM Editor</NeonText>
            </h1>

            <p className="text-gray-400 max-w-2xl mx-auto">
              View and edit ROM files with hex editing, pattern search,
              checksum verification, and side-by-side diff comparison.
            </p>
          </div>

          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`
              max-w-2xl mx-auto p-8 lg:p-12 rounded-lg border-2 border-dashed
              transition-all duration-200 text-center
              ${
                isDragging
                  ? "border-retro-cyan bg-retro-cyan/10"
                  : "border-retro-grid/50 hover:border-retro-grid"
              }
              ${isLoading ? "opacity-50 pointer-events-none" : ""}
            `}
          >
            {/* Icon */}
            <div className="mb-6">
              <svg
                className={`w-16 h-16 mx-auto ${
                  isDragging ? "text-retro-cyan" : "text-retro-pink"
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                />
              </svg>
            </div>

            {/* Instructions */}
            <h2 className="text-xl font-semibold text-white mb-2">
              {isDragging ? "Drop file here" : "Open a ROM file"}
            </h2>
            <p className="text-gray-400 mb-6">
              Drag and drop a file here, or click to browse
            </p>

            {/* File Input (hidden) */}
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileInputChange}
              accept=".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg,.nes,.sfc,.smc,.gb,.gbc,.gba,.n64,.z64,.v64,.md,.smd,.gen,.gg,.sms,.pce,.a26,.a78,.lnx,.jag,.cdi,.nds,.3ds,.cia,.xci,.nsp,.wad,.dol,.gcm,.iso,.wbfs,.cso,.pbp,.chd"
              className="hidden"
            />

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                variant="pink"
                size="lg"
                onClick={handleOpenClick}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <svg
                      className="animate-spin -ml-1 mr-2 h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Loading...
                  </>
                ) : (
                  <>
                    <svg
                      className="w-5 h-5 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                      />
                    </svg>
                    Open File
                  </>
                )}
              </Button>

              <Button
                variant="ghost"
                size="lg"
                onClick={() => router.push("/tools/binary-rom-editor/edit")}
                disabled={isLoading}
              >
                <svg
                  className="w-5 h-5 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Create Empty
              </Button>
            </div>

            {/* File Info */}
            <p className="text-xs text-gray-500 mt-6">
              Maximum file size: {formatFileSize(MAX_FILE_SIZE)}
            </p>
          </div>

          {/* Features */}
          <div className="mt-12 lg:mt-16 max-w-4xl mx-auto">
            <h3 className="text-lg font-semibold text-white text-center mb-8">
              Features
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <FeatureCard
                icon={
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                }
                title="Hex View"
                description="View and edit raw binary data in hex, decimal, binary, or octal format"
              />
              <FeatureCard
                icon={
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                }
                title="Pattern Search"
                description="Find hex patterns, text strings, or wildcards throughout the file"
              />
              <FeatureCard
                icon={
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                }
                title="Checksums"
                description="Calculate CRC32, MD5, SHA-1, and SHA-256 checksums for verification"
              />
              <FeatureCard
                icon={
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                  />
                }
                title="Diff Compare"
                description="Side-by-side comparison of two ROM files with difference highlighting"
              />
              <FeatureCard
                icon={
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
                  />
                }
                title="Data Inspector"
                description="View selected bytes as different data types (integers, floats, strings)"
              />
              <FeatureCard
                icon={
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                  />
                }
                title="Character Editor"
                description="Detect and edit character ROM regions directly in the Character Editor"
              />
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
}

function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <div className="p-4 rounded-lg bg-retro-navy/50 border border-retro-grid/30">
      <div className="w-10 h-10 rounded-lg bg-retro-pink/10 flex items-center justify-center mb-3">
        <svg
          className="w-5 h-5 text-retro-pink"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          {icon}
        </svg>
      </div>
      <h4 className="text-white font-medium mb-1">{title}</h4>
      <p className="text-sm text-gray-400">{description}</p>
    </div>
  );
}
