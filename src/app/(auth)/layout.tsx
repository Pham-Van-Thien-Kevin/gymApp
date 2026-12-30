// Server Component: een simpele, gecentreerde layout voor login en registratie.
// De haakjes in "(auth)" maken er een route group van: de map telt niet mee in
// de URL, dus deze pagina's staan op /login en /register.
import type { ReactNode } from "react";
import { Brand } from "@/components/nav/brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <Brand className="mb-10" />
      {children}
    </main>
  );
}
