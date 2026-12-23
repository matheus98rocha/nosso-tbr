"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";

import { useUserStore } from "@/stores/userStore";

import { ReviewsService } from "../services";
import type {
  UnreadReviewsNotice,
  UnreadReviewsNoticeOptions,
} from "../types/reviewUnread.types";
import { reviewQueryKeys } from "../utils";
import {
  collectUnreadReviewCursorPages,
  haveLoadedAllUnreadReviews,
  newestReviewCursor,
} from "../utils/reviewUnreadCursor";

const service = new ReviewsService();
const UNREAD_CURSOR_LIMIT = 200;
const UNREAD_CURSOR_PAGE_CAP = 25;

export function useUnreadReviewsNotice(
  options: UnreadReviewsNoticeOptions = {},
): UnreadReviewsNotice {
  const markSeen = Boolean(options.markSeen);
  const loadedReviewIds = options.loadedReviewIds ?? [];
  const userId = useUserStore((state) => state.user?.id ?? null);
  const queryClient = useQueryClient();
  const failedMarkKey = useRef<string | null>(null);

  const query = useQuery({
    queryKey: reviewQueryKeys.unreadNotice(userId),
    queryFn: () =>
      collectUnreadReviewCursorPages(
        (before) => service.listUnreadReviewCursors(UNREAD_CURSOR_LIMIT, before),
        UNREAD_CURSOR_LIMIT,
        UNREAD_CURSOR_PAGE_CAP,
      ),
    enabled: Boolean(userId),
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const unread = useMemo(() => query.data?.cursors ?? [], [query.data]);
  const unreadIds = useMemo(() => unread.map((cursor) => cursor.id), [unread]);
  const hasUnread = Boolean(userId) && query.isSuccess && unread.length > 0;
  const loadedKey = loadedReviewIds.join(",");
  const unreadKey = unreadIds.join(",");
  const unreadSnapshotComplete = Boolean(query.data?.complete);

  const { isPending: isMarkingSeen, mutate: markFeedSeen } = useMutation({
    mutationFn: (cursor: { createdAt: string; id: string }) =>
      service.markReviewFeedSeen(cursor),
    onSuccess: () => {
      failedMarkKey.current = null;
      void queryClient.invalidateQueries({
        queryKey: reviewQueryKeys.unreadNotice(userId),
      });
    },
    onError: () => {
      failedMarkKey.current = unreadKey;
    },
  });

  useEffect(() => {
    if (!markSeen || !userId || !query.isSuccess || unread.length === 0) {
      return;
    }

    if (!unreadSnapshotComplete) {
      return;
    }

    if (!haveLoadedAllUnreadReviews(unread, loadedReviewIds)) {
      return;
    }

    if (isMarkingSeen || failedMarkKey.current === unreadKey) {
      return;
    }

    const cursor = newestReviewCursor(unread);
    if (!cursor) {
      return;
    }

    markFeedSeen(cursor);
  }, [
    isMarkingSeen,
    loadedKey,
    loadedReviewIds,
    markFeedSeen,
    markSeen,
    query.isSuccess,
    unread,
    unreadKey,
    unreadSnapshotComplete,
    userId,
  ]);

  return useMemo(
    () => ({ hasUnread, unreadIds }),
    [hasUnread, unreadIds],
  );
}
