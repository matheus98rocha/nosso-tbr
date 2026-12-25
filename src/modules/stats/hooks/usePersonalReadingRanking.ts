import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { QUERY_KEYS } from "@/constants/keys";
import { useReadingYears } from "@/hooks/useReadingYears";
import { isUnauthorizedError } from "@/lib/api/isUnauthorizedError";
import { StatsService } from "@/modules/stats/services/stats.service";
import type {
  PersonalReadingRankingKind,
  ReadingRankingMetric,
} from "@/modules/stats/types/stats.types";
import { buildPersonalRanking } from "@/modules/stats/utils/buildPersonalRanking";
import {
  pageRankingRows,
  rankingPageCount,
} from "@/modules/stats/utils/pageRankingRows";
import { useUserStore } from "@/stores/userStore";

const statsService = new StatsService();

export function usePersonalReadingRanking(kind: PersonalReadingRankingKind) {
  const router = useRouter();
  const [selectedYear, setSelectedYear] = useState<number | undefined>(
    undefined,
  );
  const [metric, setMetric] = useState<ReadingRankingMetric>("pages");
  const [page, setPage] = useState(0);

  const userId = useUserStore((state) => state.user?.id);
  const yearKey = selectedYear ?? "all";
  const readerKey = userId ?? "anonymous";
  const queryKey =
    kind === "author"
      ? QUERY_KEYS.stats.authorRanking(readerKey, yearKey)
      : QUERY_KEYS.stats.genreRanking(readerKey, yearKey);

  const {
    data: baseRows,
    isLoading: isLoadingBaseRows,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey,
    queryFn: () =>
      kind === "author"
        ? statsService.getMyAuthorReadingRanking(selectedYear)
        : statsService.getMyGenreReadingRanking(selectedYear),
    enabled: Boolean(userId),
    staleTime: 0,
    gcTime: 1000 * 60 * 10,
    refetchOnMount: "always",
  });

  const ranked = useMemo(
    () => buildPersonalRanking(baseRows, metric),
    [baseRows, metric],
  );

  const totalPages = useMemo(
    () => rankingPageCount(ranked.length),
    [ranked.length],
  );

  const pageRows = useMemo(
    () => pageRankingRows(ranked, page),
    [page, ranked],
  );

  const { data: years, isLoading: isLoadingYears } = useReadingYears();

  const yearOptions = useMemo(() => years ?? [], [years]);
  const isLoading = useMemo(
    () => !userId || isLoadingBaseRows || isLoadingYears,
    [isLoadingBaseRows, isLoadingYears, userId],
  );

  const handleSelectYear = useCallback((year: number | undefined) => {
    setSelectedYear(year);
    setPage(0);
  }, []);

  const handleSetMetric = useCallback((next: ReadingRankingMetric) => {
    setMetric(next);
    setPage(0);
  }, []);

  const handleSetPage = useCallback((next: number) => {
    setPage(next);
  }, []);

  useEffect(() => {
    if (totalPages === 0) {
      if (page !== 0) {
        setPage(0);
      }
      return;
    }

    if (page >= totalPages) {
      setPage(totalPages - 1);
    }
  }, [page, totalPages]);

  useEffect(() => {
    if (!isError || !isUnauthorizedError(error)) return;

    toast("Sessão expirada", {
      description: "Faça login novamente para continuar.",
      className: "toast-error",
    });
    router.push("/auth");
  }, [error, isError, router]);

  return {
    ranked,
    pageRows,
    page,
    totalPages,
    selectedYear,
    yearOptions,
    metric,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    handleSelectYear,
    handleSetMetric,
    handleSetPage,
    setPage,
  };
}
