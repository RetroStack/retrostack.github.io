import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getComponentBySlug, listComponentSlugs } from "@/resources/catalog/lib/catalog";
import { Page as PartPage } from "@/resources/catalog/views/part/Page";

// Static export: every slug is generated at build time, nothing at runtime.
export const dynamicParams = false;

export function generateStaticParams() {
  return listComponentSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const entry = getComponentBySlug(slug);
  if (!entry) return { title: "Component - RetroStack" };
  return {
    title: `${entry.id} - Component Catalog - RetroStack`,
    description: entry.description,
  };
}

export default async function ComponentDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = getComponentBySlug(slug);
  if (!entry) notFound();
  return <PartPage entry={entry} />;
}
