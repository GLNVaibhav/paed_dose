"use client";

import { useState } from "react";
import { Menu, Bell, CircleHelp } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return <div className="min-h-screen bg-slate-50/70 lg:flex"><Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />{mobileOpen && <button aria-label="Close navigation overlay" className="fixed inset-0 z-30 bg-slate-900/20 lg:hidden" onClick={() => setMobileOpen(false)} />}
    <div className="flex min-h-screen min-w-0 flex-1 flex-col"><header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-border bg-white/95 px-4 backdrop-blur sm:px-8"><div className="flex items-center gap-3"><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button><div className="hidden sm:block"><p className="text-sm font-semibold text-slate-900">Clinical workspace</p><p className="text-xs text-slate-500">Outpatient paediatric care</p></div></div><div className="flex items-center gap-1 sm:gap-2"><Button variant="ghost" size="icon" aria-label="Help"><CircleHelp className="h-[18px] w-[18px] text-slate-500" /></Button><Button variant="ghost" size="icon" aria-label="Notifications"><Bell className="h-[18px] w-[18px] text-slate-500" /></Button><div className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-primary">DR</div></div></header><main className="flex-1"><div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-8 lg:px-10 lg:py-9">{children}</div></main></div>
  </div>;
}
