import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
};

export function Button({
  className,
  variant = "default",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
        variant === "default" && "bg-[color:var(--primary)] text-[color:var(--primary-foreground)] hover:opacity-90",
        variant === "secondary" &&
          "bg-[color:var(--secondary)] text-[color:var(--secondary-foreground)] hover:opacity-90",
        variant === "ghost" && "bg-transparent text-[color:var(--foreground)] hover:bg-black/5",
        variant === "danger" && "bg-[color:var(--danger)] text-white hover:opacity-90",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-sm",
        className,
      )}
      {...props}
    />
  );
}
