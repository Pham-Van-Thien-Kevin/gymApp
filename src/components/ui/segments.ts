// Een rij keuzes waarvan er één actief is (thema, check-in, sporter/trainer, …).
// SEGMENTS is de bak, SEGMENT één keuze: een <label> met een onzichtbare radioknop
// erin. has-[:checked] kleurt het label als zijn radioknop aan staat, zonder JavaScript.
// Voor een <button role="radio"> doet aria-checked: hetzelfde.
export const SEGMENTS = "grid gap-1 rounded-xl bg-chalk/10 p-1";
export const SEGMENT =
  "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-center text-sm font-semibold text-chalk/80 hover:bg-chalk/10 " +
  "aria-checked:bg-primary aria-checked:text-on-primary has-[:checked]:bg-primary has-[:checked]:text-on-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary";
