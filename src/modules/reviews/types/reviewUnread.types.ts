import type { ReviewCursor } from "./reviews.types";

export type ReviewUnreadCursor = ReviewCursor;

export type UnreadReviewsNoticeOptions = {
  markSeen?: boolean;
  loadedReviewIds?: string[];
};

export type UnreadReviewsNotice = {
  hasUnread: boolean;
  unreadIds: string[];
};
