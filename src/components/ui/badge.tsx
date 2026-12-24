import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("inline-flex items-center rounded-full border border-primary/15 bg-primary/5 px-2.5 py-0.5 text-xs font-semibold text-primary", className)} {...props} />;
}
