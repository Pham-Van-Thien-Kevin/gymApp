// Klein hulpje om Tailwind-classes samen te voegen en lege waarden weg te laten:
// cn("p-4", isActive && "bg-primary") → "p-4 bg-primary" of "p-4".
// Bij een conflict wint de laatste class: cn("p-4", "p-0") → "p-0". Zo kan je een
// component een eigen className geven die de standaardstijl echt overschrijft.
export { cn } from "cn";
