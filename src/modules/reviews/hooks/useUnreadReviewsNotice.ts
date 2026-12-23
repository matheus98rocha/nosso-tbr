"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

import { useUserStore } from "@/stores/userStore";

import { ReviewsService } from "../services";
import type {
  UnreadReviewsNotice,
  UnreadReviewsNoticeOptions,
} from "../types/reviewUnread.types";
import { reviewQueryKeys } from "../utils";
import { haveLoadedAllUnreadReviews } from "../utils/reviewUnreadCursor";

const service = new ReviewsService();

export function useUnreadReviewsNotice(
  options: UnreadReviewsNoticeOptions = {},
): UnreadReviewsNotice {
  const markSeen = Boolean(options.markSeen);
  const loadedReviewIds = options.loadedReviewIds ?? [];
  const userId = useUserStore((state) => state.user?.id ?? null);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: reviewQueryKeys.unreadNotice(userId),
    queryFn: () => service.listUnreadReviewCursors(),
    enabled: Boolean(userId),
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const unread = useMemo(() => query.data ?? [], [query.data]);
  const hasUnread = Boolean(userId) && query.isSuccess && unread.length > 0;
  const loadedKey = loadedReviewIds.join(",");

  const { isPending: isMarkingSeen, mutate: markFeedSeen } = useMutation({
    mutationFn: () => service.markReviewFeedSeen(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: reviewQueryKeys.unreadNotice(userId),
      });
    },
  });

  useEffect(() => {
    if (!markSeen || !userId || !query.isSuccess || unread.length === 0) {
      return;
    }

    if (!haveLoadedAllUnreadReviews(unread, loadedReviewIds)) {
      return;
    }

    if (isMarkingSeen) {
      return;
    }

    markFeedSeen();
  }, [
    isMarkingSeen,
    loadedKey,
    loadedReviewIds,
    markFeedSeen,
    markSeen,
    query.isSuccess,
    unread,
    userId,
  ]);

  return useMemo(() => ({ hasUnread }), [hasUnread]);
}
