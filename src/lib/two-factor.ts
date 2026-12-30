// Tweestapsverificatie (2FA) met een authenticator-app. Supabase zet in elke sessie
// een niveau ("aal"): aal1 = enkel ingelogd met je wachtwoord, aal2 = ook met een code.
// Gedeeld door de proxy, lib/auth en de instellingen; bewust zonder "server-only".
type Factor = { id: string; factor_type: string; status: string };

/** De ingestelde authenticator, of undefined. "unverified" = begonnen maar nooit bevestigd. */
export function activeAuthenticator(factors: Factor[] | undefined) {
  return factors?.find((factor) => factor.factor_type === "totp" && factor.status === "verified");
}

/** Moet deze sessie nog een code ingeven? Enkel als je zelf een authenticator instelde. */
export function needsCode(aal: string | undefined, factors: Factor[] | undefined) {
  return aal !== "aal2" && activeAuthenticator(factors) !== undefined;
}

/** "123 456" → "123456"; null als het geen 6 cijfers zijn. */
export function parseCode(value: unknown): string | null {
  const code = String(value ?? "").replace(/\s/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

/**
 * Dezelfde sleutel als link voor Apple Wachtwoorden. "apple-otpauth:" opent op iPhone
 * meteen die app, en met het domein als issuer stelt ze je bewaarde Liftlog-login voor.
 */
export function applePasswordsUrl(uri: string, domain: string) {
  const url = new URL(uri.replace(/^otpauth:/, "apple-otpauth:"));
  url.searchParams.set("issuer", domain);
  return url.href;
}
