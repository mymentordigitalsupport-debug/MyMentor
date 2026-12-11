import type { Metadata } from "next";
import { DiscoveryCard, PublicDiscoveryPage } from "@/components/public/PublicDiscoveryPage";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

export const metadata: Metadata = { title: "Craig Petersen | Founder of My Mentor", description: "Learn about Craig Petersen, founder of My Mentor and the recovery journey behind the platform.", alternates: { canonical: "/about/craig-petersen" } };

const personData = JSON.stringify({ "@context": "https://schema.org", "@type": "ProfilePage", url: `${PUBLIC_SITE_URL}/about/craig-petersen`, mainEntity: { "@type": "Person", name: "Craig Petersen", url: `${PUBLIC_SITE_URL}/about#creator`, jobTitle: "Founder of My Mentor", worksFor: { "@id": `${PUBLIC_SITE_URL}/#organization` } } }).replace(/</g, "\\u003c");

export default function CraigPetersenPage() {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: personData }} /><PublicDiscoveryPage eyebrow="Founder profile" title="Craig Petersen and the story behind My Mentor" intro="Craig Petersen founded My Mentor to make recovery education, reflection, and practical support easier to access."><DiscoveryCard title="Experience and mission"><p>Craig’s personal journey through substance abuse and recovery shaped My Mentor’s focus on honest education, steady structure, and humane support.</p><p className="mt-4">The platform brings together books, guided lessons, reflection, and daily action for people moving from survival toward purpose.</p></DiscoveryCard><DiscoveryCard title="Learn more"><p>Read the full <a className="underline" href="/about">My Mentor story</a>, explore the <a className="underline" href="/courses">course overview</a>, or contact support at <a className="underline" href="mailto:mymentordigitalsupport@gmail.com">mymentordigitalsupport@gmail.com</a>.</p></DiscoveryCard></PublicDiscoveryPage></>;
}
