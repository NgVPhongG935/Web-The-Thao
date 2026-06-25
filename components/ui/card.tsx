import { cn } from "@/lib/utils";

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-sm border border-border bg-card p-5 shadow-sm", className)}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function CardValue({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("font-heading text-2xl font-semibold mt-1 tabular-nums", className)} {...props} />;
}

export { Card, CardTitle, CardValue };
