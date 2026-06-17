import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[24px] border border-[color:var(--border)] bg-[color:var(--card)]/96 shadow-[0_12px_36px_rgba(28,25,23,0.06)] backdrop-blur",
        className,
      )}
      {...props}
    />
  );
}
