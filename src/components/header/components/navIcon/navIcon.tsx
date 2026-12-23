import type { NavDestinationIconProps } from "../../types/navDestinationIcon.types";
import NavDestinationIcon from "../navDestinationIcon";
import NavReviewsIcon from "../navReviewsIcon";

export default function NavIcon({ label, className }: NavDestinationIconProps) {
  if (label === "Resenhas") {
    return <NavReviewsIcon label={label} className={className} />;
  }

  return <NavDestinationIcon label={label} className={className} />;
}
