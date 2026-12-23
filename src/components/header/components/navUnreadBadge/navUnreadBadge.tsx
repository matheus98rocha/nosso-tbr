import type { NavUnreadBadgeProps } from "../../types/navUnreadBadge.types";

export default function NavUnreadBadge({ label }: NavUnreadBadgeProps) {
  return (
    <span
      className="absolute -top-0.5 -right-1 size-2 rounded-full bg-[var(--destructive)] ring-2 ring-[var(--reading-surface)]"
      aria-label={label}
    />
  );
}
