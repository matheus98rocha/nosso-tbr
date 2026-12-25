"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { QUERY_KEYS } from "@/constants/keys";
import { BookService } from "@/services/books/books.service";
import { useUserStore } from "@/stores/userStore";
import type { BookDomain } from "@/types/books.types";
import type { FiltersOptions } from "@/types/filters";

import type { FocusBook, FocusPageProgress } from "../../types/focus.types";

const FOCUS_BOOK_FILTERS: FiltersOptions = {
  readers: [],
  status: ["reading"],
  gender: [],
  view: "todos",
  userId: "",
  bookId: "",
  authorId: "",
  year: undefined,
  myBooks: false,
  focusReaderId: "",
};

const bookService = new BookService();
const FETCH_SIZE = 48;

function toFocusBook(
  book: BookDomain,
  pages: FocusPageProgress,
): FocusBook | null {
  if (typeof book.id !== "string") return null;

  return {
    id: book.id,
    title: book.title,
    author: book.author || "Autor desconhecido",
    authorIds: book.authorIds ?? (book.authorId ? [book.authorId] : []),
    imageUrl: book.image_url,
    pages: book.pages,
    currentPage: Math.min(book.pages, pages[book.id] ?? 1),
    readerIds: [...book.readerIds],
    chosenBy: book.chosen_by,
    userId: book.user_id,
    startDate: book.start_date ?? null,
    gender: book.gender ?? null,
    isReread: book.is_reread,
    status: book.status ?? "reading",
  };
}

export function useFocusBooks(
  pages: FocusPageProgress,
  selectedBookId: string | null = null,
) {
  const userId = useUserStore((state) => state.user?.id);

  const query = useQuery({
    queryKey: [...QUERY_KEYS.books.all, "focus", userId ?? "anon"] as const,
    queryFn: () =>
      bookService.getAll({
        relationshipUserValues: userId ? [userId] : undefined,
        filters: FOCUS_BOOK_FILTERS,
        page: 0,
        pageSize: FETCH_SIZE,
      }),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    refetchOnMount: false,
  });

  const listedBooks = useMemo<FocusBook[]>(
    () =>
      (query.data?.data ?? [])
        .map((book) => toFocusBook(book, pages))
        .filter((book): book is FocusBook => book !== null),
    [query.data?.data, pages],
  );

  const selectedInList = Boolean(
    selectedBookId && listedBooks.some((book) => book.id === selectedBookId),
  );
  const shouldFetchSelectedBook = Boolean(
    userId && selectedBookId && !query.isLoading && !selectedInList,
  );

  const selectedQuery = useQuery({
    queryKey: [
      ...QUERY_KEYS.books.all,
      "focus-selected",
      userId ?? "anon",
      selectedBookId ?? "none",
    ] as const,
    queryFn: () =>
      bookService.getAll({
        bookId: selectedBookId ?? undefined,
        relationshipUserValues: userId ? [userId] : undefined,
        page: 0,
        pageSize: 1,
      }),
    enabled: shouldFetchSelectedBook,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    refetchOnMount: false,
  });

  const selectedBook = useMemo(() => {
    const raw = selectedQuery.data?.data?.[0];
    return raw ? toFocusBook(raw, pages) : null;
  }, [pages, selectedQuery.data?.data]);

  const books = useMemo(() => {
    if (
      !selectedBook ||
      listedBooks.some((book) => book.id === selectedBook.id)
    ) {
      return listedBooks;
    }

    return [selectedBook, ...listedBooks];
  }, [listedBooks, selectedBook]);

  const isLoading =
    query.isLoading ||
    (shouldFetchSelectedBook &&
      (selectedQuery.isLoading || selectedQuery.isFetching));
  const selectedLookupFailed = Boolean(
    shouldFetchSelectedBook && selectedQuery.isError && !selectedBook,
  );
  const isError =
    selectedLookupFailed ||
    (query.isError && !(selectedBookId && selectedBook));

  return {
    books,
    isLoading,
    isError,
  };
}
