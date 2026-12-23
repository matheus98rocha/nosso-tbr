import type { ReviewUnreadCursor } from "../types/reviewUnread.types";

export function isReviewCursorNewer(
  candidate: ReviewUnreadCursor,
  baseline: ReviewUnreadCursor | null,
): boolean {
  if (!baseline) return true;

  const candidateTime = Date.parse(candidate.createdAt);
  const baselineTime = Date.parse(baseline.createdAt);

  if (candidateTime !== baselineTime) {
    return candidateTime > baselineTime;
  }

  return candidate.id > baseline.id;
}

export function listUnreadReviewCursors(
  latest: ReviewUnreadCursor[],
  lastSeen: ReviewUnreadCursor | null,
): ReviewUnreadCursor[] {
  return latest.filter((cursor) => isReviewCursorNewer(cursor, lastSeen));
}

export function haveLoadedAllUnreadReviews(
  unread: ReviewUnreadCursor[],
  loadedReviewIds: string[],
): boolean {
  if (unread.length === 0) return true;
  const loaded = new Set(loadedReviewIds);
  return unread.every((cursor) => loaded.has(cursor.id));
}

export function newestReviewCursor(
  latest: ReviewUnreadCursor[],
): ReviewUnreadCursor | null {
  return latest[0] ?? null;
}
