export type ReadingRatingStarsRowProps = {
  displayValue: number | null;
  disabled?: boolean;
  onPick: (stars: number) => void;
  onClear?: () => void;
  ariaOwnsSuffix?: string;
};
