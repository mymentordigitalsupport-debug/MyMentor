import type { Metadata } from "next";
import { DiscoveryCard, PublicDiscoveryPage } from "@/components/public/PublicDiscoveryPage";

export const metadata: Metadata = { title: "Editorial Policy | My Mentor", description: "How My Mentor prepares and reviews public recovery education content.", alternates: { canonical: "/editorial-policy" } };

export default function EditorialPolicyPage() { return <PublicDiscoveryPage eyebrow="Trust and sources" title="How we approach public education." intro="My Mentor aims to publish clear, responsible material that respects the complexity of recovery and personal growth."><DiscoveryCard title="Editorial standards"><p>Public content should be practical, respectful, and clear about its purpose. Personal experience and faith-based guidance are not substitutes for emergency care or qualified medical treatment.</p></DiscoveryCard><DiscoveryCard title="Accuracy and updates"><p>We review public material when it changes, identify the author where available, and correct errors when they are found. For urgent health or safety concerns, contact an appropriate qualified professional or emergency service.</p></DiscoveryCard></PublicDiscoveryPage>; }
