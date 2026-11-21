import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

const getDefaultMaxLength = (type?: string): number => {
  switch (type) {
    case "email":
      return 100;
    case "password":
      return 128;
    case "url":
      return 2048;
    case "tel":
      return 32;
    default:
      return 1000;
  }
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, maxLength, ...props }, ref) => {
    // Enforce defensive character bounds to prevent browser DOM and state memory exhaustion
    const isNonTextInput =
      type === "number" ||
      type === "checkbox" ||
      type === "radio" ||
      type === "range" ||
      type === "file" ||
      type === "color";
    const effectiveMaxLength = maxLength ?? (isNonTextInput ? undefined : getDefaultMaxLength(type));

    return (
      <div className="w-full">
        <input
          type={type}
          maxLength={effectiveMaxLength}
          className={cn(
            "flex h-9 w-full rounded-md border border-border/80 bg-secondary/30 px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            error && "border-destructive focus-visible:ring-destructive",
            className
          )}
          ref={ref}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };
