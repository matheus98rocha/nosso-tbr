"use client";

import { useCallback, useMemo, useState } from "react";

import {
  filterReviewBooks,
  reviewAllowed,
  sortReviewBooksByStatusPriority,
} from "../utils";
import { useReviewBookOptions } from "./useReviewBookOptions";

export function useReviewBookPicker(enabled: boolean) {
  const { books, isLoading, isError } = useReviewBookOptions(enabled);
  const [query, setQuery] = useState("");

  const onQueryChange = useCallback((value: string) => {
    setQuery(value);
  }, []);

  const reviewableBooks = useMemo(
    () => books.filter((book) => reviewAllowed(book.status) || book.hasReview),
    [books],
  );
  const sortedBooks = useMemo(
    () => sortReviewBooksByStatusPriority(reviewableBooks),
    [reviewableBooks],
  );
  const visibleBooks = useMemo(
    () => filterReviewBooks(sortedBooks, query),
    [sortedBooks, query],
  );

  return useMemo(
    () => ({
      query,
      onQueryChange,
      visibleBooks,
      isLoading,
      isError,
    }),
    [isError, isLoading, onQueryChange, query, visibleBooks],
  );
}
