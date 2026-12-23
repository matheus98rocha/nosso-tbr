"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";

import { REVIEWS_PATH } from "@/lib/routes/reviews";
import { UserSocialService } from "@/services/userSocial/userSocial.service";
import { useUserStore } from "@/stores/userStore";

import { openReviewBlank } from "../stores";
import type { ReviewTab } from "../types";
import { parseReviewTab, scopeFromTab } from "../utils";
import { useReviewFeed } from "./useReviewFeed";
import { useUnreadReviewsNotice } from "./useUnreadReviewsNotice";

const social = new UserSocialService();

export function useReviewsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const userId = useUserStore((state) => state.user?.id);
  const tab = parseReviewTab(searchParams.get("aba"));
  const scope = scopeFromTab(tab);
  const feed = useReviewFeed(scope);
  const loadedReviewIds = useMemo(
    () => feed.reviews.map((review) => review.id),
    [feed.reviews],
  );
  const notice = useUnreadReviewsNotice({
    markSeen:
      tab === "geral" &&
      !feed.isLoading &&
      !feed.isFetching &&
      !feed.isError,
    loadedReviewIds,
  });
  const unreadKey = notice.unreadIds.join(",");
  const loadedKey = loadedReviewIds.join(",");
  const refetchedUnreadKey = useRef<string | null>(null);

  useEffect(() => {
    if (tab !== "geral" || feed.isLoading || feed.isFetching || feed.isError) {
      return;
    }

    const missingUnread = notice.unreadIds.some(
      (id) => !loadedReviewIds.includes(id),
    );
    if (!missingUnread || refetchedUnreadKey.current === unreadKey) {
      return;
    }

    refetchedUnreadKey.current = unreadKey;
    void feed.refetch();
  }, [
    feed,
    feed.isError,
    feed.isFetching,
    feed.isLoading,
    loadedKey,
    loadedReviewIds,
    notice.unreadIds,
    tab,
    unreadKey,
  ]);

  const following = useQuery({
    queryKey: ["userSocial", "following", userId],
    queryFn: () => social.getFollowingIds(),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2,
  });

  const setTab = useCallback(
    (next: ReviewTab) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "geral") params.delete("aba");
      else params.set("aba", next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname || REVIEWS_PATH);
    },
    [pathname, router, searchParams],
  );

  return useMemo(
    () => ({
      tab,
      scope,
      setTab,
      feed,
      followsNobody: following.isSuccess && following.data.length === 0,
      openComposer: openReviewBlank,
    }),
    [feed, following.data, following.isSuccess, scope, setTab, tab],
  );
}
