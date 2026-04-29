import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  title: "Local Image Optimizer",
  description:
    "Compress and convert image batches directly in your browser without uploading files to a server.",
  keywords: [
    "image optimizer",
    "browser image compression",
    "AVIF converter",
    "WebP converter",
    "Next.js portfolio project",
  ],
  creator: "Chuy Blanco",
  openGraph: {
    title: "Local Image Optimizer",
    description:
      "Private browser-based image compression and conversion for JPEG, PNG, WebP, and AVIF.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Local Image Optimizer",
    description:
      "Private browser-based image compression and conversion for JPEG, PNG, WebP, and AVIF.",
  },
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[var(--app-bg)] text-[var(--ink)] font-sans">
        {children}
      </body>
    </html>
  );
}
