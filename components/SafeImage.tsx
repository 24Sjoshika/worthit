"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  showRepresentativeTag?: boolean;
}

export function SafeImage({
  src,
  alt,
  className,
  fill = true,
  width,
  height,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
  priority = false,
  showRepresentativeTag = false,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={cn(
          "flex h-full w-full flex-col items-center justify-center bg-[#F6F7F9] text-[#64748B]",
          className
        )}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="h-5 w-5 stroke-[1.5]" />
        <span className="mt-1.5 px-3 text-center text-[11px] font-medium">
          Image unavailable
        </span>
      </div>
    );
  }

  return (
    <>
      {fill ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          onError={() => setFailed(true)}
          className={cn("object-cover object-center", className)}
        />
      ) : (
        <Image
          src={src}
          alt={alt}
          width={width || 800}
          height={height || 520}
          sizes={sizes}
          priority={priority}
          unoptimized
          onError={() => setFailed(true)}
          className={cn("object-cover object-center", className)}
        />
      )}
      {showRepresentativeTag && (
        <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-[#111827]/75 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-white backdrop-blur-[2px]">
          Representative photo
        </span>
      )}
    </>
  );
}
