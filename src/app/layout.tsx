import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import { AnonymousSignIn } from "@/components/auth/anonymous-sign-in";
import { isSharedWorkspace } from "@/lib/demo-workspace";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Variable names match the shadcn theme in globals.css (--font-sans, --font-geist-mono).
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

// The display face (R6 decision): Archivo's width axis lets `font-display`
// set it condensed (62%) at weight 800. Home hero and empty states only.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ploy Ads Manager",
  description: "From a store URL to 9:16 image ads.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* The shared demo workspace signs visitors in on the server (src/proxy.ts). */}
        {!isSharedWorkspace() && <AnonymousSignIn />}
        {/* AI Elements components use shadcn tooltips, which need this provider. */}
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster />
        {/* Vercel Web Analytics: anonymous page views on deployed builds only. */}
        <Analytics />
      </body>
    </html>
  );
}
