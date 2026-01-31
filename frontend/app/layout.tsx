import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

// Configure Montserrat Font
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "LogicGraph AI",
  description: "The Neuro-Symbolic Truth Engine",
  icons: {
    icon: '/icon.svg', // Ensure you have an icon or remove this line
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning is essential for Next.js dark mode handling
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${montserrat.variable} font-sans antialiased bg-background text-foreground`}
        style={{ fontFamily: 'var(--font-montserrat)' }} // Force Montserrat override
      >
        {children}
      </body>
    </html>
  );
}