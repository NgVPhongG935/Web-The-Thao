import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CategoryPageContent } from "@/components/product/CategoryPageContent";
import { getCategoryBySlug, categories } from "@/lib/data/categories";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  return {
    title: category?.name ?? "Danh mục",
    description: category?.description,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-16 text-center">Đang tải...</div>}>
      <CategoryPageContent slug={slug} />
    </Suspense>
  );
}
