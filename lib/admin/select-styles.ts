import { cn } from "@/lib/utils";

/** Native &lt;select&gt; trong admin — popup tối, chữ sáng */
export const adminSelectClassName = cn(
  "admin-native-select border border-white/15 bg-white/[0.06] px-3 text-sm text-zinc-50 outline-none",
  "[color-scheme:dark]",
  "focus:ring-1 focus:ring-primary/40",
);

export const adminSelectMdClassName = cn(adminSelectClassName, "h-10 w-full rounded-xl");

export const adminSelectRoundClassName = cn(adminSelectClassName, "h-10 rounded-full");

export const adminSelectSmClassName = cn(adminSelectClassName, "h-9 rounded-full text-xs");
