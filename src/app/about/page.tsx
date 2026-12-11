import type { Metadata } from "next";
import { AboutPage } from "@/components/about/AboutPage";
import "./about.css";

export const metadata: Metadata = {
  title: "About Craig Petersen and My Mentor",
  description:
    "Meet Craig Petersen, founder of My Mentor, and learn how his recovery journey shaped this guided platform for healing, reflection, and personal growth.",
  alternates: { canonical: "/about" },
};

const aboutStructuredData = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "AboutPage",
  url: "https://www.mymentor.digital/about",
  name: "About Craig Petersen and My Mentor",
  description: "The story, mission, and founder behind My Mentor.",
  mainEntity: { "@id": "https://www.mymentor.digital/about#craig-petersen" },
}).replace(/</g, "\\u003c");

export default function Page() {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: aboutStructuredData }} /><AboutPage /></>;
}
