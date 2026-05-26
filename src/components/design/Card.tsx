import { cn } from "@/lib/utils";

export function Card({
  className,
  children,
  as: Tag = "div",
  ...props
}: {
  className?: string;
  children: React.ReactNode;
  as?: React.ElementType;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={cn(
        "bg-surface-elevated border border-rule rounded-[8px] shadow-[0_1px_0_rgba(27,26,23,0.04),0_2px_6px_rgba(27,26,23,0.04)]",
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
