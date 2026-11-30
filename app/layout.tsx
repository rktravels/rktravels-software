import type { Metadata, Viewport } from "next";
import { Sora } from "next/font/google";
import "./globals.css";
import { DashboardShell } from "@/components/DashboardShell";
import { AuthProvider } from "@/context/AuthContext";
import { PwaProvider } from "@/context/PwaContext";

const sora = Sora({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-sora",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RK Travels",
  description: "RK Travels - Fleet, Bookings & Operations Management Portal",
  applicationName: "RK Travels",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RK Travels",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/app-icon.png", sizes: "any", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/app-icon.png", sizes: "any", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#f16623",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sora.variable} ${sora.className} h-full antialiased`}
    >
      <head>
        <meta name="theme-color" content="#f16623" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="RK Travels" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="min-h-full bg-[#f8fafc] text-slate-800 antialiased font-sans font-normal selection:bg-[#f16623]/20 selection:text-[#f16623]">
        <PwaProvider>
          <AuthProvider>
            <DashboardShell>{children}</DashboardShell>
          </AuthProvider>
        </PwaProvider>
      </body>
    </html>
  );
}
