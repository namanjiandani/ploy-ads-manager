import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AnonymousSignIn } from "@/components/auth/anonymous-sign-in";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Variable names match the shadcn theme in globals.css (--font-sans, --font-geist-mono).
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* AI Elements components use shadcn tooltips, which need this provider. */}
        <AnonymousSignIn />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
