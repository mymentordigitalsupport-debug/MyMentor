import type { Metadata } from "next";
import Link from "next/link";
import { DiscoveryCard, PublicDiscoveryPage } from "@/components/public/PublicDiscoveryPage";

export const metadata: Metadata = { title: "Recovery Courses | My Mentor", description: "Explore My Mentor’s guided recovery course and upcoming educational programs.", alternates: { canonical: "/courses" } };

export default function CoursesPage() {
  return <PublicDiscoveryPage eyebrow="Courses" title="A clear path forward, one lesson at a time." intro="My Mentor combines structured chapters, practical action, and reflection. The available course is Uprooting Drug Abuse; other programs remain in development."><DiscoveryCard title="Uprooting Drug Abuse"><p>A full guided course exploring addiction, recovery, identity, responsibility, spiritual growth, and restoration.</p><p className="mt-5"><Link className="font-semibold underline" href="/courses/uprooting-drug-abuse">View the course overview →</Link></p></DiscoveryCard><DiscoveryCard title="Upcoming programs"><p>From Addicts to Leaders and Protecting the Next Generation are unfinished book projects and are not currently offered as completed courses.</p><p className="mt-5"><Link className="underline" href="/books">Browse the public book information →</Link></p></DiscoveryCard></PublicDiscoveryPage>;
}
