import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductPageContent } from "@/components/product/ProductPageContent";
import { fetchPbProductRecords } from "@/lib/catalog";
import { products } from "@/lib/data/products";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = true;

export async function generateStaticParams() {
  const params = products.map((p) => ({ slug: p.slug }));
  const seen = new Set(params.map((p) => p.slug));
  try {
    const pbRecords = await fetchPbProductRecords();
    for (const record of pbRecords) {
      if (!seen.has(record.slug)) {
        seen.add(record.slug);
        params.push({ slug: record.slug });
      }
    }
  } catch {
    // PocketBase có thể chưa chạy lúc build
  }
  return params;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const mock = products.find((p) => p.slug === slug);
  return {
    title: mock?.name ?? slug.replaceAll("-", " "),
    description: mock?.description,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">
          Đang tải...
        </div>
      }
    >
      <ProductPageContent slug={slug} />
    </Suspense>
  );
}
