import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { StoreProvider } from "@/lib/store/provider";
import { QueryProvider } from "@/lib/query/provider";
import PageTransition from "@/components/providers/PageTransition";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbf8ef",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ByteBin — Your developer workspace",
    template: "%s | ByteBin",
  },
  description:
    "Connect GitHub repositories, explore code with AI, find commits, and collaborate in one developer workspace with ByteBin and Tlux.",
  applicationName: "ByteBin",
  keywords: ["developer workspace", "AI code assistant", "GitHub repository tools", "code search", "commit search", "ByteBin"],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "ByteBin",
    title: "ByteBin — Your developer workspace",
    description: "Connect GitHub repositories, explore code with AI, find commits, and collaborate in one developer workspace.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "ByteBin developer workspace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ByteBin — Your developer workspace",
    description: "Connect repositories, explore code with AI, and keep your development work in context.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <StoreProvider>
          <QueryProvider>
            <PageTransition>{children}</PageTransition>
            <ToastContainer />
          </QueryProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
