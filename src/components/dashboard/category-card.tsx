import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";

type CategoryCardProps = { title: string; description: string; icon: LucideIcon; href: string; tone: string };
export function CategoryCard({ title, description, icon: Icon, href, tone }: CategoryCardProps) {
  return <Link href={href} className="group block"><Card className="h-full p-4 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-blue-200 group-hover:shadow-md"><div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-md ${tone}`}><Icon className="h-5 w-5" /></div><div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-900">{title}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></div><ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-primary" /></div></Card></Link>;
}
