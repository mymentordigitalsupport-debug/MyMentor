import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { PwaProvider } from "@/components/pwa-provider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { MentorChatPreview } from "@/components/chat/MentorChatPreview";
import { NavigationLoader } from "@/components/ui/NavigationLoader";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

const siteStructuredData = JSON.stringify([
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "My Mentor",
    url: PUBLIC_SITE_URL,
    logo: `${PUBLIC_SITE_URL}/assets/images/favicon.png`,
    description:
      "A guided course of healing, reflection, recovery, and personal growth.",
    "@id": `${PUBLIC_SITE_URL}/#organization`,
    founder: { "@id": `${PUBLIC_SITE_URL}/about#craig-petersen` },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "mymentordigitalsupport@gmail.com",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${PUBLIC_SITE_URL}/about#craig-petersen`,
    name: "Craig Petersen",
    url: `${PUBLIC_SITE_URL}/about#creator`,
    jobTitle: "Founder of My Mentor",
    description:
      "Craig Petersen is the founder of My Mentor, a guided recovery, reflection, and personal growth platform.",
    worksFor: { "@id": `${PUBLIC_SITE_URL}/#organization` },
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "My Mentor",
    url: PUBLIC_SITE_URL,
    publisher: { "@id": `${PUBLIC_SITE_URL}/#organization` },
  },
]).replace(/</g, "\\u003c");

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_SITE_URL),
  title: {
    default: "My Mentor | Craig Petersen's Guided Recovery Platform",
    template: "%s — My Mentor",
  },
  description:
    "My Mentor, founded by Craig Petersen, offers guided recovery, reflection, and personal growth through structured courses, books, and daily support.",
  creator: "Craig Petersen",
  publisher: "My Mentor",
  authors: [{ name: "Craig Petersen", url: `${PUBLIC_SITE_URL}/about#creator` }],
  applicationName: "My Mentor",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/assets/images/favicon.png",
    apple: "/assets/icons/pwa-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "My Mentor",
  },
  openGraph: {
    title: "My Mentor — We Transform Together",
    description:
      "A guided course of healing, reflection, recovery, and personal growth.",
    type: "website",
    url: PUBLIC_SITE_URL,
    siteName: "My Mentor",
  },
  twitter: {
    card: "summary",
  },
};

export const viewport: Viewport = {
  themeColor: "#F6F3ED",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: siteStructuredData }}
        />
      </head>
      <body suppressHydrationWarning>
        <ToastProvider>
          <SmoothScroll />
          <PwaProvider>
            <Suspense fallback={null}>
              <NavigationLoader />
            </Suspense>
            {children}
            <SiteFooter />
            <MentorChatPreview />
          </PwaProvider>
          <Analytics />
          <SpeedInsights />
        </ToastProvider>
      </body>
    </html>
  );
}

