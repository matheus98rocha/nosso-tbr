export const PERSONAL_RANKING_PAGE_SIZE = 5;

export function pageRankingRows<T>(
  rows: T[],
  page: number,
  pageSize = PERSONAL_RANKING_PAGE_SIZE,
): T[] {
  const safePage = Number.isFinite(page) ? Math.max(0, Math.floor(page)) : 0;
  const safeSize = Math.max(1, pageSize);
  const start = safePage * safeSize;

  return rows.slice(start, start + safeSize);
}

export function rankingPageCount(
  total: number,
  pageSize = PERSONAL_RANKING_PAGE_SIZE,
): number {
  if (total <= 0) {
    return 0;
  }

  return Math.ceil(total / Math.max(1, pageSize));
}
