import type { Metadata } from "next";
import { getEnv } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignalDesk Softphone",
  description: "A white-label Twilio softphone for calls, SMS, and call logs.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const env = getEnv();

  return (
    <html lang="en" style={{ "--primary": env.WHITE_LABEL_PRIMARY_COLOR } as React.CSSProperties}>
      <body>{children}</body>
    </html>
  );
}
