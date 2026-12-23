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

export async function collectUnreadReviewCursorPages(
  loadPage: (
    before: ReviewUnreadCursor | null,
  ) => Promise<ReviewUnreadCursor[]>,
  pageSize: number,
  maxPages: number,
): Promise<{ cursors: ReviewUnreadCursor[]; complete: boolean }> {
  const cursors: ReviewUnreadCursor[] = [];
  let before: ReviewUnreadCursor | null = null;

  for (let page = 0; page < maxPages; page += 1) {
    const next = await loadPage(before);
    cursors.push(...next);
    if (next.length < pageSize) {
      return { cursors, complete: true };
    }
    before = next[next.length - 1] ?? null;
    if (!before) {
      return { cursors, complete: true };
    }
  }

  return { cursors, complete: false };
}
