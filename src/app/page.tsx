import type { Metadata } from "next";
import { HeroSection } from "@/components/landing/HeroSection";
import { LandingSections } from "@/components/landing/LandingSections";
import { PublicNavigation } from "@/components/landing/PublicNavigation";

export const metadata: Metadata = {
  title: "My Mentor | Craig Petersen's Guided Recovery Platform",
  description:
    "My Mentor, founded by Craig Petersen, offers guided recovery, reflection, and personal growth through structured courses, books, and daily support.",
  alternates: { canonical: "/" },
};

export default function LandingPage() {
  return (
    <main className="landing-page relative min-h-screen bg-cream">
      <PublicNavigation />
      <HeroSection />
      <LandingSections />
    </main>
  );
}
