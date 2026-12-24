import { cn } from "@/lib/utils";

export function Alert({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div role="note" className={cn("relative w-full rounded-lg border p-4", className)} {...props} />; }
