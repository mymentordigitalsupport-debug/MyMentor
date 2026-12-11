import type { Metadata } from "next";
import { DiscoveryCard, PublicDiscoveryPage } from "@/components/public/PublicDiscoveryPage";

export const metadata: Metadata = { title: "Contact My Mentor", description: "Contact My Mentor support for account, payment, and platform questions.", alternates: { canonical: "/contact" } };

export default function ContactPage() { return <PublicDiscoveryPage eyebrow="Support" title="A clear way to reach us." intro="Questions about My Mentor, account access, payments, or the course? Contact support directly."><DiscoveryCard title="My Mentor support"><p>Email <a className="underline" href="mailto:mymentordigitalsupport@gmail.com">mymentordigitalsupport@gmail.com</a>. Include enough context for us to help, but never send passwords or payment card details.</p></DiscoveryCard></PublicDiscoveryPage>; }
