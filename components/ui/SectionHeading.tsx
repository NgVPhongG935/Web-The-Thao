interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
}: SectionHeadingProps) {
  const centered = align === "center";

  return (
    <div className={`mb-10 md:mb-14 ${centered ? "text-center" : "text-left"}`}>
      {eyebrow && (
        <p className="text-[11px] uppercase tracking-[0.22em] text-primary font-medium mb-3">
          {eyebrow}
        </p>
      )}
      <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-semibold tracking-tight text-balance">
        {title}
      </h2>
      {subtitle && (
        <p
          className={`mt-3 text-sm text-muted-foreground max-w-xl text-pretty ${
            centered ? "mx-auto" : ""
          }`}
        >
          {subtitle}
        </p>
      )}
      <div className={`accent-bar ${centered ? "" : "mx-0"}`} />
    </div>
  );
}
