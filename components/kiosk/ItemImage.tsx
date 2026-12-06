"use client";
import { useState, type ReactNode } from "react";
import { bundledImage } from "@/core/dataSource";

/** Local bundled picture, or the category-icon fallback. Never hits the network. */
export function ItemImage({
  id,
  alt = "",
  className,
  fallback,
}: {
  id: string;
  alt?: string;
  className?: string;
  fallback: ReactNode;
}) {
  const src = bundledImage(id);
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" onError={() => setBroken(true)} className={className} />
  );
}
