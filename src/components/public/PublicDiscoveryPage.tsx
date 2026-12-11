import { PublicNavigation } from "@/components/landing/PublicNavigation";

export function PublicDiscoveryPage({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f8f5ee] text-[#193c2b]">
      <PublicNavigation />
      <div className="mx-auto max-w-5xl px-6 py-20 sm:px-10 lg:py-28">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#6b806d]">{eyebrow}</p>
        <h1 className="mt-5 max-w-4xl font-serif-heading text-5xl leading-[0.95] tracking-tight sm:text-7xl">{title}</h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-[#536558]">{intro}</p>
        <div className="mt-14 space-y-8">{children}</div>
      </div>
    </main>
  );
}

export function DiscoveryCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-3xl border border-[#d8d6c8] bg-white/70 p-7 shadow-sm sm:p-9"><h2 className="font-serif-heading text-3xl text-[#193c2b]">{title}</h2><div className="mt-4 leading-7 text-[#536558]">{children}</div></section>;
}
