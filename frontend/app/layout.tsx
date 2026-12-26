import type { ReactNode } from "react";
import "./base.css";
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hans" data-astryx-theme="site">
      <body>{children}</body>
    </html>
  );
}
