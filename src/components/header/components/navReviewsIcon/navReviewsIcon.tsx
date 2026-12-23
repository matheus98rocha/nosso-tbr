"use client";

import { useUnreadReviewsNotice } from "@/modules/reviews/hooks/useUnreadReviewsNotice";

import type { NavDestinationIconProps } from "../../types/navDestinationIcon.types";
import NavDestinationIcon from "../navDestinationIcon";
import NavUnreadBadge from "../navUnreadBadge";

export default function NavReviewsIcon({
  label,
  className,
}: NavDestinationIconProps) {
  const { hasUnread } = useUnreadReviewsNotice();

  return (
    <span className="relative inline-flex">
      <NavDestinationIcon label={label} className={className} />
      {hasUnread ? <NavUnreadBadge label="Novas resenhas" /> : null}
    </span>
  );
}
