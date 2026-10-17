import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import SmoothScroll from "@/components/providers/SmoothScroll";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { StoreProvider } from "@/lib/store/provider";
import { QueryProvider } from "@/lib/query/provider";
import PageTransition from "@/components/providers/PageTransition"
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbf8ef",
};

export const metadata: Metadata = {
  title: "ByteBin — Build Better, Together",
  description: "Explore repositories, understand code, and make your next idea real with ByteBin.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <StoreProvider>
          <QueryProvider>
            <SmoothScroll>
              <PageTransition>
              {children}
              </PageTransition>
            </SmoothScroll>
            <ToastContainer />
          </QueryProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
