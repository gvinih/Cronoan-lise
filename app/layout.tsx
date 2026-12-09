import type { Metadata } from "next";
import "./styles.css";
export const metadata: Metadata = { title: "APP Cronoanálise", description: "Gestão de processos e estudos de tempo" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
