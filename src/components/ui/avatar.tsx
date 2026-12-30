// Server Component: initialen in een rondje. Versiering (aria-hidden): de volledige
// naam staat er altijd naast, dus een schermlezer hoeft de letters niet te horen.
export function Avatar({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  const initials = (words[0]?.[0] ?? "?") + (words.length > 1 ? words.at(-1)![0] : "");
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-glow text-sm font-bold text-on-primary uppercase"
    >
      {initials}
    </span>
  );
}
