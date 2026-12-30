// Server Component: een datum als kalenderblaadje ("ma / 28 / dec"). Overal waar je
// een training in een lijst ziet, staat de datum zo op dezelfde plaats.
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";

export function DateTile({ date, large = false, trained = false }: { date: string; large?: boolean; /** Gekleurd: op deze dag is er getraind. */ trained?: boolean }) {
  return (
    <time
      dateTime={date}
      className={cn("flex shrink-0 flex-col items-center justify-center rounded-xl text-center", trained ? "bg-primary text-on-primary" : "bg-tint/10", large ? "size-24 gap-1.5" : "h-16 w-14 gap-1")}
    >
      <span className={cn("font-medium", !trained && "text-chalk/70", large ? "text-sm/none" : "text-xs/none")}>{formatDate(date, { weekday: "short" })}</span>
      <span className={cn("font-bold tabular-nums", large ? "text-4xl/none" : "text-xl/none")}>{formatDate(date, { day: "numeric" })}</span>
      <span className={cn(!trained && "text-chalk/70", large ? "text-sm/none" : "text-xs/none")}>{formatDate(date, { month: "short" })}</span>
    </time>
  );
}
