import type { Status } from "@/types/books.types";

import { REVIEW_MAX_LENGTH, REVIEW_WARN_LENGTH } from "../constants";
import type { ReviewComposerMode } from "../types";
import { reviewAllowed, reviewStarsAvailable } from "./currentBookStatus";

export type ReviewContentTone = "ok" | "warn" | "limit";

export function reviewContentState(value: string) {
  const length = value.length;
  const trimmed = value.trim();
  const tone: ReviewContentTone =
    length >= REVIEW_MAX_LENGTH ? "limit" : length >= REVIEW_WARN_LENGTH ? "warn" : "ok";

  return {
    length,
    trimmed,
    tone,
    counter: `${length}/${REVIEW_MAX_LENGTH}`,
  };
}

export function canSubmitReview(input: {
  mode: ReviewComposerMode;
  stars: number | null;
  content: string;
  bookStatus: Status;
}) {
  const allowed = reviewAllowed(input.bookStatus);
  const starsAvailable = reviewStarsAvailable(input.bookStatus);
  const starsMissing = input.stars === null;
  const starsOk =
    starsMissing ||
    (starsAvailable && input.stars !== null && input.stars >= 1 && input.stars <= 5);
  const text = input.content.trim();
  const publishesReview = allowed && starsOk && text.length > 0;
  const savesRatingOnly =
    input.mode === "finish" &&
    input.bookStatus === "finished" &&
    !starsMissing &&
    starsOk &&
    text.length === 0;

  return {
    publishesReview,
    savesRatingOnly,
    starsAvailable,
    ok: publishesReview || savesRatingOnly,
  };
}
