import type {
  PersonalReadingRankingBase,
  PersonalReadingRankingEntry,
  ReadingRankingMetric,
} from "@/modules/stats/types/stats.types";

export function buildPersonalRanking(
  rows: PersonalReadingRankingBase[] | undefined,
  metric: ReadingRankingMetric,
): PersonalReadingRankingEntry[] {
  const list = [...(rows ?? [])];

  list.sort((left, right) => {
    if (metric === "books") {
      if (right.booksRead !== left.booksRead) {
        return right.booksRead - left.booksRead;
      }
      if (right.totalPages !== left.totalPages) {
        return right.totalPages - left.totalPages;
      }
    } else {
      if (right.totalPages !== left.totalPages) {
        return right.totalPages - left.totalPages;
      }
      if (right.booksRead !== left.booksRead) {
        return right.booksRead - left.booksRead;
      }
    }

    return left.label.localeCompare(right.label, "pt-BR");
  });

  return list.map((row, index) => ({
    ...row,
    rank: index + 1,
  }));
}
