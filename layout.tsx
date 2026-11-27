import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "ATELIER — гардероб и AI-стилист", description: "Собирай образы из своих вещей и получай советы по стилю с актуальными источниками.", icons: {icon:"/favicon.svg"} };
export default function Layout({children}:{children:React.ReactNode}) { return <html lang="ru"><body>{children}</body></html>; }
