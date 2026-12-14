import { cn } from "@/lib/utils";

export function SectionHeading({ eyebrow, title, description, align = "left", className }: {
  eyebrow?: string; title: string; description?: string; align?: "left" | "center"; className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-gold-dark">{eyebrow}</p>}
      <h2 className="font-display text-3xl leading-tight tracking-tight text-ink sm:text-4xl">{title}</h2>
      {description && <p className="mt-4 text-base leading-7 text-muted">{description}</p>}
    </div>
  );
}
