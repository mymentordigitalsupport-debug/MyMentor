import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DiscoveryCard, PublicDiscoveryPage } from "@/components/public/PublicDiscoveryPage";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

const books = {
  "uprooting-drug-abuse": { title: "Uprooting Drug Abuse", description: "The completed My Mentor course book about addiction, recovery, identity, and restoration.", status: "Completed course book" },
  "from-addicts-to-leaders": { title: "From Addicts to Leaders", description: "An unfinished sample book about moving from recovery toward responsibility, character, and service.", status: "Sample book in development" },
  "protecting-the-next-generation": { title: "Protecting the Next Generation", description: "An unfinished sample book about helping families build safer homes and stronger futures.", status: "Sample book in development" },
} as const;

export function generateStaticParams() { return Object.keys(books).map((slug) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { const slug = (await params).slug; const book = books[slug as keyof typeof books]; return book ? { title: `${book.title} | My Mentor`, description: book.description, alternates: { canonical: `/books/${slug}` } } : {}; }

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) { const slug = (await params).slug as keyof typeof books; const book = books[slug]; if (!book) notFound(); const data = JSON.stringify({ "@context": "https://schema.org", "@type": "Book", name: book.title, description: book.description, author: { "@type": "Person", name: "Craig Petersen", url: `${PUBLIC_SITE_URL}/about#creator` }, publisher: { "@type": "Organization", name: "My Mentor", url: PUBLIC_SITE_URL }, url: `${PUBLIC_SITE_URL}/books/${slug}` }).replace(/</g, "\\u003c"); return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} /><PublicDiscoveryPage eyebrow="Book overview" title={book.title} intro={book.description}><DiscoveryCard title={book.status}><p>{book.description}</p>{slug !== "uprooting-drug-abuse" && <p className="mt-4">This project is still being finished and is not offered as a completed course.</p>}</DiscoveryCard><DiscoveryCard title="Read more"><p><Link className="underline" href="/books">Return to all books →</Link></p></DiscoveryCard></PublicDiscoveryPage></>; }
