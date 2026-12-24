import { BookOpen, Calculator, ClipboardCheck, LayoutDashboard, Settings, Stethoscope } from "lucide-react";
import type { NavigationItem } from "@/types/navigation";

export const navigationItems: NavigationItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Dose Calculator", href: "/calculator", icon: Calculator },
  { label: "Medicines", href: "/medicines", icon: Stethoscope },
  { label: "Clinical References", href: "/references", icon: BookOpen },
  { label: "Protocol Management", href: "/protocols", icon: ClipboardCheck },
  { label: "Settings", href: "/settings", icon: Settings },
];
