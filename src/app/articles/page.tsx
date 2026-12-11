import type { Metadata } from "next";
import Link from "next/link";
import { PublicDiscoveryPage } from "@/components/public/PublicDiscoveryPage";
import { getPublishedArticles } from "@/lib/articles";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

export const metadata: Metadata = { title: "Articles | My Mentor", description: "Public recovery, reflection, and personal growth articles from My Mentor contributors.", alternates: { canonical: "/articles" } };

export default async function ArticlesPage() {
  const articles = await getPublishedArticles().catch(() => []);
  const data = JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", name: "My Mentor Articles", url: `${PUBLIC_SITE_URL}/articles`, description: "Public recovery, reflection, and personal growth articles." }).replace(/</g, "\\u003c");
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} /><PublicDiscoveryPage eyebrow="Public reading" title="Ideas for the road ahead." intro="Practical writing about recovery, reflection, family, faith, and purposeful growth."><section className="grid gap-5 sm:grid-cols-2">{articles.length ? articles.map((article) => <article key={article.id} className="rounded-3xl border border-[#d8d6c8] bg-white/70 p-7"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b806d]">{article.category?.name ?? "My Mentor"}</p><h2 className="mt-3 font-serif-heading text-3xl"><Link className="hover:underline" href={`/articles/${article.slug}`}>{article.title}</Link></h2><p className="mt-3 leading-7 text-[#536558]">{article.excerpt}</p></article>) : <div className="rounded-3xl border border-[#d8d6c8] bg-white/70 p-8 sm:col-span-2"><h2 className="font-serif-heading text-3xl">More reading is on the way.</h2><p className="mt-3 leading-7 text-[#536558]">Public articles will appear here as they are published.</p></div>}</section></PublicDiscoveryPage></>;
}
