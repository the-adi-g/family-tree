import { cn } from "@/lib/utils";

export function SectionLabel({
  children,
  className,
  count,
}: {
  children: React.ReactNode;
  className?: string;
  count?: number;
}) {
  return (
    <div className={cn("flex items-baseline gap-3 mb-3", className)}>
      <span className="small-caps">{children}</span>
      {count !== undefined && (
        <span className="text-foreground-faint text-xs tabular">
          {count}
        </span>
      )}
      <span className="flex-1 hairline mt-[7px]" />
    </div>
  );
}
