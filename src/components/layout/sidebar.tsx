"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ChevronRight, X } from "lucide-react";
import { navigationItems } from "@/data/navigation";
import { cn } from "@/lib/utils";

type SidebarProps = { mobileOpen?: boolean; onClose?: () => void };

export function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  return (
    <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-white transition-transform duration-200 lg:static lg:translate-x-0", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
      <div className="flex h-20 items-center justify-between border-b border-border px-6">
        <Link href="/" className="flex items-center gap-3" onClick={onClose}>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white"><Activity className="h-5 w-5" /></span>
          <span><span className="block text-sm font-bold tracking-tight text-slate-900">Paed<span className="text-primary">Dose</span></span><span className="block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">Clinical workspace</span></span>
        </Link>
        <button className="rounded-md p-1 text-slate-400 hover:bg-slate-100 lg:hidden" aria-label="Close navigation" onClick={onClose}><X className="h-5 w-5" /></button>
      </div>
      <nav className="flex-1 px-3 py-6" aria-label="Primary navigation">
        <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</p>
        <div className="space-y-1">
          {navigationItems.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={onClose} className={cn("group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors", active ? "bg-blue-50 text-primary" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900")} aria-current={active ? "page" : undefined}><Icon className={cn("h-[18px] w-[18px]", active ? "text-primary" : "text-slate-400 group-hover:text-slate-600")} /><span className="flex-1">{item.label}</span>{active && <ChevronRight className="h-4 w-4 text-primary/60" />}</Link>;
          })}
        </div>
      </nav>
      <div className="border-t border-border p-4"><div className="rounded-md bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-700">Clinical release</p><p className="mt-1 text-xs leading-5 text-slate-500">Locked · Review only</p></div></div>
    </aside>
  );
}
