"use server";
// Server Actions voor de authenticator-app. Supabase Auth bewaart de geheime sleutel en
// controleert de codes; wij geven ze enkel door. De eigen tabellen van de app blijven ongemoeid.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { homeForRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { activeAuthenticator, parseCode } from "@/lib/two-factor";
import type { ActionState } from "@/components/ui/form";

const WRONG_CODE = "Die code klopt niet (meer). Neem de code die nu in je app staat.";

export type Enrollment = { factorId: string; qr: string; secret: string; uri: string };

/** Stap 1 van het instellen: een nieuwe sleutel, als QR-code en als tekst. */
export async function startTwoFactor(): Promise<{ enrollment?: Enrollment; error?: string }> {
  if (!(await getCurrentProfile())) redirect("/login");
  const supabase = await createClient();
  const { data: current } = await supabase.auth.getUser();
  if (activeAuthenticator(current.user?.factors)) return { error: "Je hebt al een authenticator ingesteld." };

  // Een eerdere poging die je niet afmaakte, ruimen we eerst op.
  for (const factor of current.user?.factors ?? []) {
    if (factor.factor_type === "totp") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: APP_NAME, friendlyName: "Authenticator" });
  if (error) return { error: `Instellen lukte niet: ${error.message}` };
  return { enrollment: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri } };
}

/** Stap 2: pas als één code klopt, staat de beveiliging echt aan. */
export async function confirmTwoFactor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getCurrentProfile())) redirect("/login");
  const code = parseCode(formData.get("code"));
  if (!code) return { error: "Vul de 6 cijfers uit je app in." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: String(formData.get("factorId")), code });
  if (error) return { error: WRONG_CODE };
  revalidatePath("/", "layout");
  return { success: "Je authenticator is ingesteld." };
}

/** Uitzetten kan enkel met een geldige code: een open laptop is niet genoeg. */
export async function stopTwoFactor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getCurrentProfile())) redirect("/login");
  const error = await checkCode(formData);
  if (error) return { error };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const factor = activeAuthenticator(data.user?.factors);
  if (factor) {
    const result = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (result.error) return { error: `Uitzetten lukte niet: ${result.error.message}` };
  }
  revalidatePath("/", "layout");
  return { success: "Je authenticator is uitgezet." };
}

/** Inloggen, tweede stap. Geen getCurrentProfile(): die laat je net nog niet binnen. */
export async function verifyLoginCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const error = await checkCode(formData);
  if (error) return { error };
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  // Enkel doorsturen naar een pad binnen je eigen sectie (geen "open redirect").
  const home = homeForRole(profile.role);
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith(`${home}/`) ? next : home);
}

/** Geeft een foutmelding terug, of null als de code klopt. De sessie wordt dan aal2. */
async function checkCode(formData: FormData): Promise<string | null> {
  const code = parseCode(formData.get("code"));
  if (!code) return "Vul de 6 cijfers uit je app in.";
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const factor = activeAuthenticator(data.user.factors);
  if (!factor) return "Er is geen authenticator ingesteld.";
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (!error) return null;
  return error.status === 429 ? "Te veel pogingen. Wacht even en probeer opnieuw." : WRONG_CODE;
}
