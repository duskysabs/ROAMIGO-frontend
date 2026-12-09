import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const inter = Inter ({
  variable: "--font-sans",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "ROAMIGO | Planet J Rent A Car",
  description:
    "Driver-included Custom Trips and fixed-route Cebu Tour Packages, powered by ROAMIGO.",
  icons: {
    icon: "/images/planet-j-logo.png",
    apple: "/images/planet-j-logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
