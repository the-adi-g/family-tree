import { cn } from "@/lib/utils";
import { forwardRef } from "react";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string;
};

export const Field = forwardRef<HTMLInputElement, FieldProps>(
  ({ label, hint, error, className, id, ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="small-caps">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            "h-10 px-3 bg-transparent border-b border-rule text-foreground placeholder:text-foreground-faint font-sans text-[15px] focus:border-accent focus:outline-none transition-colors duration-150",
            error && "border-accent",
            className,
          )}
          {...props}
        />
        {hint && !error && (
          <span className="text-xs text-foreground-faint">{hint}</span>
        )}
        {error && (
          <span className="text-xs text-accent">{error}</span>
        )}
      </div>
    );
  },
);
Field.displayName = "Field";
