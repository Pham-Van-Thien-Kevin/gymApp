// Server Component: de tweede stap van het inloggen, enkel voor wie een
// authenticator instelde. De proxy stuurt je hierheen na je wachtwoord.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { needsCode } from "@/lib/two-factor";
import { SubmitButton } from "@/components/ui/submit-button";
import { signOut } from "../../actions";
import { verifyLoginCode } from "../../two-factor-actions";
import { CodeForm } from "@/components/settings/code-form";

export const metadata: Metadata = { title: "Code invullen", robots: { index: false } };

export default async function LoginCodePage({ searchParams }: PageProps<"/login/code">) {
  const { next } = await searchParams;
  const supabase = await createClient();
  const [{ data: claims }, { data }] = await Promise.all([supabase.auth.getClaims(), supabase.auth.getUser()]);
  if (!data.user) redirect("/login");
  // Niets (meer) in te vullen: de proxy stuurt je vanaf "/" naar je eigen startpagina.
  if (!needsCode(claims?.claims.aal, data.user.factors)) redirect("/");

  return (
    <>
      <h1 className="text-4xl font-bold tracking-tight">Nog één stap</h1>
      <p className="mt-2 mb-8 text-chalk/70">Open je authenticator-app en vul de code van Liftlog in.</p>
      <CodeForm action={verifyLoginCode} submitLabel="Verder" hidden={{ next: typeof next === "string" ? next : "" }} autoFocus autoSubmit />
      <form action={signOut} className="mt-4">
        <SubmitButton variant="ghost" pendingLabel="Uitloggen…">
          Met een ander account inloggen
        </SubmitButton>
      </form>
    </>
  );
}
