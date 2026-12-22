import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Marea",
  description: "A generative musical party game.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
