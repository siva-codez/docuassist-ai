import type { Metadata } from "next";
import ThemeRegistry from "@/components/layout/ThemeRegistry";
import AppShell from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "DocuMind AI — AWS-Powered Document Assistant",
  description:
    "Upload documents, extract knowledge, and ask grounded questions with source citations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ThemeRegistry>
          <AppShell>{children}</AppShell>
        </ThemeRegistry>
      </body>
    </html>
  );
}
