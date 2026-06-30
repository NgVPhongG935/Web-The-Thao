"use client";

import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

export function StarRating({
  value,
  onChange,
  size = "md",
  readOnly = false,
}: {
  value: number;
  onChange?: (rating: number) => void;
  size?: "sm" | "md";
  readOnly?: boolean;
}) {
  const iconClass = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";

  return (
    <div className="inline-flex gap-0.5" role={readOnly ? "img" : "radiogroup"} aria-label={`${value} sao`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        const StarBtn = readOnly ? "span" : "button";
        return (
          <StarBtn
            key={star}
            {...(!readOnly && {
              type: "button" as const,
              onClick: () => onChange?.(star),
            })}
            className={cn(
              !readOnly && "cursor-pointer hover:scale-110 transition-transform",
            )}
          >
            <Star
              className={cn(
                iconClass,
                filled ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40",
              )}
            />
          </StarBtn>
        );
      })}
    </div>
  );
}
