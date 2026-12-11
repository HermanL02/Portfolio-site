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
  // Required so per-post `openGraph.url` and `alternates.canonical` resolve to
  // absolute URLs; without it social crawlers get relative paths and drop the
  // preview card entirely.
  metadataBase: new URL("https://www.hermanyiqunliang.com"),
  title: {
    default: "Herman Liang — Software Engineer @ Suitely",
    template: "%s — Herman Liang",
  },
  description: "Herman Liang, Software Engineer at Suitely. Integrations, APIs, TypeScript/Node and GKE in hospitality tech.",
  icons: {
    icon: [
      {
        url: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="%231f3a6e"/><path d="M10 8v16M22 8v16M10 16h12" stroke="white" stroke-width="3" stroke-linecap="round"/></svg>',
        type: 'image/svg+xml',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
