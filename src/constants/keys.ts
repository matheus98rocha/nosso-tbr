// constants/keys.ts
import { FiltersOptions } from "@/types/filters";

export const INITIAL_FILTERS: FiltersOptions = {
  readers: [],
  status: [],
  gender: [],
  view: "todos",
  userId: "",
  bookId: "",
  authorId: "",
  year: undefined,
  myBooks: false,
  focusReaderId: "",
};

/**
 * Ordena as chaves de um objeto de forma determinística.
 * Útil para garantir que a Query Key do React Query seja idêntica
 * mesmo que as propriedades do objeto de filtros mudem de ordem no estado.
 */
export function sortObjectKeys<T extends Record<string, unknown>>(obj: T): T {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return obj;
  }

  const sortedKeys = Object.keys(obj).sort() as Array<keyof T>;

  return sortedKeys.reduce((acc, key) => {
    acc[key] = obj[key];
    return acc;
  }, {} as T);
}

export const QUERY_KEYS = {
  books: {
    all: ["books"] as const,
    list: (
      filters: FiltersOptions,
      search: string,
      page: number,
      userId?: string,
    ) =>
      [
        ...QUERY_KEYS.books.all,
        "list",
        sortObjectKeys({
          ...filters,
          readers: [...filters.readers].sort(),
          status: [...filters.status].sort(),
          gender: [...filters.gender].sort(),
        }),
        search,
        page,
        userId,
      ] as const,
  },
  shelves: {
    all: ["bookshelves"] as const,
  },
  authors: {
    all: ["authors"] as const,
    list: (
      page: number,
      search: string,
      sortBy = "createdAt",
      sortAscending = true,
    ) =>
      [
        ...QUERY_KEYS.authors.all,
        "list",
        page,
        search,
        sortBy,
        sortAscending,
      ] as const,
  },
  stats: {
    all: ["statistics"] as const,
    byReader: (reader: string) =>
      [...QUERY_KEYS.stats.all, "reader", reader] as const,
    collaboration: (reader: string) =>
      [...QUERY_KEYS.stats.all, "collaboration", reader] as const,
    leaderboard: (year: number | "all") =>
      [...QUERY_KEYS.stats.all, "leaderboard", year] as const,
    authorRanking: (reader: string, year: number | "all") =>
      [...QUERY_KEYS.stats.all, "author-ranking", reader, year] as const,
    genreRanking: (reader: string, year: number | "all") =>
      [...QUERY_KEYS.stats.all, "genre-ranking", reader, year] as const,
  },
  bookFavorites: {
    all: ["bookFavorites"] as const,
    byUser: (userId: string) => ["bookFavorites", userId] as const,
  },
  bookReadingRatings: {
    all: ["bookReadingRatings"] as const,
    batch: (userId: string, sortedBookIds: string[]) =>
      ["bookReadingRatings", userId, sortedBookIds.join(",")] as const,
  },
  search: {
    all: ["search"] as const,
    autocomplete: (term: string) =>
      [...QUERY_KEYS.search.all, "autocomplete", term] as const,
  },
  admin: {
    all: ["admin"] as const,
    users: ["admin", "users"] as const,
    invites: ["admin", "invites"] as const,
  },
  registration: {
    all: ["registration"] as const,
    mode: ["registration", "mode"] as const,
  },
  community: {
    all: ["community"] as const,
    snapshot: (userId: string) =>
      [...QUERY_KEYS.community.all, "snapshot", userId] as const,
    page: (userId: string, view: string, search: string, page: number) =>
      [...QUERY_KEYS.community.all, "page", userId, view, search, page] as const,
    suggestions: (userId: string, term: string) =>
      [...QUERY_KEYS.community.all, "suggestions", userId, term] as const,
  },
  readingRecap: {
    all: ["readingRecap"] as const,
    finished: (userId: string) =>
      [...QUERY_KEYS.readingRecap.all, "finished", userId] as const,
  },
  onboarding: {
    all: ["onboarding"] as const,
    tutorial: (userId: string) =>
      [...QUERY_KEYS.onboarding.all, "tutorial", userId] as const,
    recommendations: (userId: string) =>
      [...QUERY_KEYS.onboarding.all, "recommendations", userId] as const,
  },
  popularReaders: {
    all: ["popularReaders"] as const,
    list: (userId: string) =>
      [...QUERY_KEYS.popularReaders.all, "list", userId] as const,
  },
  profile: {
    all: ["profile"] as const,
    readingShowcase: (readerId: string) =>
      [...QUERY_KEYS.profile.all, "readingShowcase", readerId] as const,
    networkCounts: (userId: string) =>
      [...QUERY_KEYS.profile.all, "networkCounts", userId] as const,
  },
} as const;
