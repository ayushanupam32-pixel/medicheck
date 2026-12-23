import type { LucideIcon } from "lucide-react";

/**
 * The top of every inner page: an icon beside the page title, then one line of introduction. Kept
 * short so the task itself starts near the top of a phone screen. It rises into place as the page
 * opens (CSS only, so there is no wait for scripts; still with reduced motion).
 */
export function PageHeader({
  icon: Icon,
  title,
  intro,
}: {
  icon: LucideIcon;
  title: string;
  intro?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div
        className="rise flex items-center gap-3 sm:gap-4"
        style={{ "--i": 0 } as React.CSSProperties}
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground sm:size-14">
          <Icon aria-hidden="true" className="size-6 sm:size-7" />
        </span>
        <h1 className="min-w-0 text-[clamp(1.5rem,6.5vw,2rem)] leading-tight font-bold tracking-tight break-words sm:text-4xl">
          {title}
        </h1>
      </div>
      {intro && (
        <p
          className="rise max-w-[60ch] text-lg leading-relaxed text-muted-foreground"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          {intro}
        </p>
      )}
    </div>
  );
}
