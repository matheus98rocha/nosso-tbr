import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OnChangeFn, SortingState } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog, DefaultPagination } from "@/components";
import { QUERY_KEYS } from "@/constants/keys";

import { AuthorUpsert, createColumns, DataTable } from "./components";
import {
  AuthorListSort,
  AuthorsService,
} from "./services/authors.service";
import { AuthorDomain } from "./types";

const PAGE_SIZE = 10;

export default function AuthorsScreen() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [currentPage, setCurrentPage] = useState(0);
  const [isAuthorModalOpen, setIsAuthorModalOpen] = useState(false);
  const [selectedAuthor, setSelectedAuthor] = useState<AuthorDomain | null>(
    null,
  );
  const [isEdit, setIsEdit] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [searchName, setSearchName] = useState("");
  const [filterName, setFilterName] = useState("");
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: false },
  ]);

  const activeSort = sorting[0];
  const sortBy: AuthorListSort =
    activeSort?.id === "name" ||
    activeSort?.id === "totalBooks" ||
    activeSort?.id === "createdAt"
      ? activeSort.id
      : "createdAt";
  const sortAscending = activeSort ? !activeSort.desc : true;

  const authorsService = useMemo(() => new AuthorsService(), []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setFilterName(searchName);
      setCurrentPage(0);
    }, 500);

    return () => clearTimeout(handler);
  }, [searchName]);

  const { data, isLoading: isLoadingAuthors } = useQuery({
    queryKey: QUERY_KEYS.authors.list(
      currentPage,
      filterName,
      sortBy,
      sortAscending,
    ),
    queryFn: () =>
      authorsService.getAuthors({
        withCountBooks: true,
        page: currentPage,
        pageSize: PAGE_SIZE,
        searchName: filterName,
        sortBy,
        sortAscending,
      }),
  });

  const totalPages = useMemo(
    () => Math.ceil((data?.total ?? 0) / PAGE_SIZE),
    [data?.total],
  );

  const handleEdit = useCallback((author: AuthorDomain) => {
    setSelectedAuthor(author);
    setIsAuthorModalOpen(true);
    setIsEdit(true);
  }, []);

  const handleDelete = useCallback((author: AuthorDomain) => {
    setSelectedAuthor(author);
    setIsDeleteModalOpen(true);
  }, []);

  const handleViewAuthorBooks = useCallback(
    (author: AuthorDomain) => {
      router.replace(`/?authorId=${author.id}`);
    },
    [router],
  );

  const columns = useMemo(
    () =>
      createColumns({
        onEdit: handleEdit,
        onDelete: handleDelete,
        onView: handleViewAuthorBooks,
      }),
    [handleEdit, handleDelete, handleViewAuthorBooks],
  );

  const { mutateAsync: deleteAutor } = useMutation({
    mutationFn: (id: string) => authorsService.deleteAuthor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["authors"] });
      toast("Autor deletado com sucesso!", {
        className: "toast-success text-white",
      });
    },
  });

  const handleClickNewAuthor = useCallback(() => {
    setIsEdit(false);
    setSelectedAuthor(null);
    setIsAuthorModalOpen(true);
  }, []);

  const handleSearchNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearchName(e.target.value);
    },
    [],
  );

  const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
    (updater) => {
      setSorting((current) => {
        const next = typeof updater === "function" ? updater(current) : updater;
        const first = next[0];
        if (
          first?.id === "name" ||
          first?.id === "totalBooks" ||
          first?.id === "createdAt"
        ) {
          return [{ id: first.id, desc: first.desc }];
        }
        return current;
      });
      setCurrentPage(0);
    },
    [],
  );

  const handleClearSearch = useCallback(() => {
    setSearchName("");
    setFilterName("");
    setCurrentPage(0);
  }, []);

  const onConfirmDelete = useCallback(
    async (id: string) => {
      await deleteAutor(id);
      setIsDeleteModalOpen(false);
    },
    [deleteAutor],
  );

  return (
    <div className="space-y-4">
      <AuthorUpsert
        isOpen={isAuthorModalOpen}
        onOpenChange={setIsAuthorModalOpen}
        onSuccess={() =>
          queryClient.invalidateQueries({ queryKey: ["authors"] })
        }
        mode={isEdit ? "edit" : "create"}
        defaultName={selectedAuthor?.name ?? ""}
        authorId={selectedAuthor?.id ?? ""}
      />

      <ConfirmDialog
        open={isDeleteModalOpen}
        onOpenChange={setIsDeleteModalOpen}
        id={selectedAuthor?.id ?? ""}
        onConfirm={onConfirmDelete}
        queryKeyToInvalidate="authors"
        title="Deletar Autor"
        buttonLabel="Deletar"
        description={`Tem certeza que deseja deletar o autor: ${selectedAuthor?.name}? Essa ação não pode ser desfeita.`}
      />

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        onClickNewAuthor={handleClickNewAuthor}
        onChangeSearch={handleSearchNameChange}
        onClearSearch={handleClearSearch}
        searchValue={searchName}
        isLoading={isLoadingAuthors}
        sorting={sorting}
        onSortingChange={handleSortingChange}
      />

      <DefaultPagination
        currentPage={currentPage}
        totalPages={totalPages}
        setCurrentPage={setCurrentPage}
      />
    </div>
  );
}
