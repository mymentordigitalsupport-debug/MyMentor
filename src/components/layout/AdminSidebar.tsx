"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import {
  BookOpenText,
  FileStack,
  LayoutDashboard,
  Newspaper,
  Layers3,
  LogOut,
  PlaySquare,
  ShieldCheck,
  Sparkles,
  MessageSquare,
  Users,
  Video,
  Wand2,
  WalletCards,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/courses", label: "Courses", icon: Layers3 },
  { href: "/admin/chapters", label: "Chapters", icon: FileStack },
  { href: "/admin/lessons", label: "Lessons", icon: BookOpenText },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/payments", label: "EFT Payments", icon: WalletCards },
  { href: "/admin/payments/settings", label: "Bank Settings", icon: WalletCards },
  { href: "/admin/articles", label: "Articles", icon: Newspaper },
  { href: "/admin/threads", label: "Threads", icon: MessageSquare },
  { href: "/admin/lesson-builder", label: "Lesson Builder", icon: Wand2 },
  { href: "/admin/media", label: "Media", icon: Video },
  { href: "/admin/quizzes", label: "Quizzes", icon: Sparkles },
  { href: "/admin/reflections", label: "Reflections", icon: ShieldCheck },
  { href: "/admin/resources", label: "Resources", icon: PlaySquare },
];

export function AdminSidebar({ pendingArticles = 0, pendingAuthors = 0, totalUsers = null }: { pendingArticles?: number; pendingAuthors?: number; totalUsers?: number | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const pendingTotal = pendingArticles + pendingAuthors;
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin-login");
    router.refresh();
  }

  return (
    <>
    <header className="sticky top-0 z-40 flex w-full items-center justify-between border-b border-mist bg-cream px-4 py-3 lg:hidden">
      <p className="font-semibold text-text">My Mentor Admin</p>
      <details className="relative">
        <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-xl border border-mist" aria-label="Open admin navigation"><Menu size={19} /></summary>
        <nav className="absolute right-0 mt-2 max-h-[75vh] w-64 overflow-y-auto rounded-2xl border border-mist bg-cream p-2 shadow-xl" aria-label="Mobile admin navigation">
          {ADMIN_NAV.map((item) => <Link key={item.href} href={item.href} className="block rounded-xl px-3 py-2.5 text-sm text-text hover:bg-sand">{item.label}</Link>)}
          <button type="button" onClick={() => void logout()} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-forest hover:bg-sand"><LogOut size={16} />Log out</button>
        </nav>
      </details>
    </header>
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 self-start border-r border-mist/80 bg-cream shadow-[8px_0_30px_rgba(31,42,36,0.04)] lg:flex lg:flex-col">
      <div className="border-b border-mist/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-cream shadow-sm">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-slate-900">My Mentor</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Admin console</p>
          </div>
          <span className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-forest px-1.5 text-[10px] font-bold text-cream" aria-label={`${pendingTotal} unread admin notification${pendingTotal === 1 ? "" : "s"}`}>{pendingTotal}</span>
        </div>
      </div>

      <nav className="sidebar-scrollbar flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2.5 py-4" aria-label="Admin navigation">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          const badge = item.href === "/admin/articles" ? pendingArticles : item.href === "/admin/users" ? totalUsers : null;
          const badgeLabel = item.href === "/admin/users" ? "users" : "pending reviews";

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-all duration-150",
                active
                  ? "border border-sage/25 bg-sage/10 text-forest shadow-sm"
                  : "text-muted hover:bg-sand hover:text-text"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-forest" : "text-muted")} />
              <span>{item.label}</span>
              {badge !== null ? <span className={cn("ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none", badge > 0 ? "bg-forest text-cream" : "bg-mist text-muted")} aria-label={`${badge} ${badgeLabel}`}>{badge}</span> : null}
            </Link>
          );
        })}
        <button type="button" onClick={() => void logout()} className="mt-2 flex items-center gap-3 rounded-2xl border border-sage/20 bg-sage/10 px-4 py-3 text-sm font-medium text-forest hover:bg-sage/15"><LogOut className="h-4 w-4" />Log out</button>
      </nav>
    </aside>
    </>
  );
}
