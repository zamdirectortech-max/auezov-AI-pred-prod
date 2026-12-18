import type { Metadata } from "next";
import "./globals.css";
import "./avatar-fix.css";
import "./top-layout.css";

export const metadata: Metadata = {
  title: "Auezov AI — виртуалды көмекші",
  description: "Auezov University білім беру жобасы және Мұхтар Әуезовтің цифрлық бейнесіне негізделген виртуалды көмекші",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kk">
      <body className="antialiased">{children}</body>
    </html>
  );
}
