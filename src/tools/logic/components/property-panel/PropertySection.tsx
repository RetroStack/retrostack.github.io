"use client";

/**
 * Collapsible property section with title
 */

import { memo, useState } from "react";

export interface PropertySectionProps {
  title: string;
  children: React.ReactNode;
  defaultCollapsed?: boolean;
}

const styles = {
  section: {
    marginBottom: 16,
  },
  sectionHeader: {
    width: "100%",
    display: "flex" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    padding: "8px 0",
    backgroundColor: "transparent",
    border: "none",
    borderBottom: "1px solid var(--border-default)",
    cursor: "pointer",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  collapseIcon: {
    fontSize: 8,
    color: "var(--text-muted)",
  },
  sectionContent: {
    display: "flex" as const,
    flexDirection: "column" as const,
    gap: 8,
  },
};

function PropertySectionComponent({
  title,
  children,
  defaultCollapsed = false,
}: PropertySectionProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  return (
    <div style={styles.section}>
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        style={styles.sectionHeader}
      >
        <span style={styles.sectionTitle}>{title}</span>
        <span style={styles.collapseIcon}>{isCollapsed ? "▶" : "▼"}</span>
      </button>
      {!isCollapsed && <div style={styles.sectionContent}>{children}</div>}
    </div>
  );
}

export const PropertySection = memo(PropertySectionComponent);
PropertySection.displayName = "PropertySection";
