// The five checks, all visible at once: what each one answers and which government office the
// answer comes from. (It used to be a scroll stack that took four screens to read.)

import type { LucideIcon } from "lucide-react";
import { Ban, IndianRupee, MapPin, PiggyBank, ShieldAlert } from "lucide-react";
import { panelClass } from "@/components/ui/field";

type Item = { key: string; title: string; body: string; source: string };

const icons: Record<string, LucideIcon> = {
  generic: PiggyBank,
  batch: ShieldAlert,
  price: IndianRupee,
  banned: Ban,
  kendra: MapPin,
};

export function HomeChecks({ items }: { items: Item[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-6">
      {items.map(({ key, title, body, source }, i) => {
        const Icon = icons[key];
        return (
          <li
            key={key}
            // Two wide cards above three narrower ones; on a tablet the last one fills its row.
            className={panelClass(
              `flex gap-4 p-5 sm:p-6 ${i < 2 ? "lg:col-span-3" : "lg:col-span-2 lg:flex-col"} ${i === 4 ? "md:max-lg:col-span-2" : ""}`,
            )}
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Icon aria-hidden="true" className="size-6" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="text-base">{body}</p>
              <p className="text-sm text-muted-foreground">{source}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
