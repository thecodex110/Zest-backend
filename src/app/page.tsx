import type { Metadata } from "next";
import { ZestLanding } from "@/components/marketing/zest-landing";
import { BRAND } from "@/lib/brand";
import { resolveSiteUrl } from "@/lib/site-url";

const description =
  "Manage customer WhatsApp conversations, CRM records, sales pipelines and follow-ups from one connected workspace.";

export const metadata: Metadata = {
  title: { absolute: `${BRAND.name} — WhatsApp CRM & Shared Team Inbox` },
  description,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: "/",
    siteName: BRAND.name,
    title: `${BRAND.name} — WhatsApp CRM & Shared Team Inbox`,
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — WhatsApp CRM & Shared Team Inbox`,
    description,
  },
};

export default function HomePage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: BRAND.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: resolveSiteUrl(),
    description,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <ZestLanding />
    </>
  );
}
