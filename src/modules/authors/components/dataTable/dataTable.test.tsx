import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColumnDef, SortingState } from "@tanstack/react-table";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthorDomain } from "../../types";
import { DataTable } from "./dataTable";

const columns: ColumnDef<AuthorDomain>[] = [
  { accessorKey: "name", header: "Autor" },
  { accessorKey: "createdAt", header: "Criado em" },
  {
    id: "actions",
    header: "Ações",
    enableSorting: false,
    cell: () => <button type="button">Editar</button>,
  },
];

const pageInCreationOrder: AuthorDomain[] = [
  { id: "1", name: "Zélia", createdAt: "2020-01-01" },
  { id: "2", name: "Ana", createdAt: "2021-01-01" },
];

function renderTable(
  onSortingChange = vi.fn(),
  sorting: SortingState = [{ id: "name", desc: false }],
) {
  render(
    <DataTable
      columns={columns}
      data={pageInCreationOrder}
      searchValue=""
      onChangeSearch={vi.fn()}
      onClickNewAuthor={vi.fn()}
      onClearSearch={vi.fn()}
      sorting={sorting}
      onSortingChange={onSortingChange}
    />,
  );
  return onSortingChange;
}

function StatefulTable() {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "name", desc: false },
  ]);

  return (
    <DataTable
      columns={columns}
      data={pageInCreationOrder}
      searchValue=""
      onChangeSearch={vi.fn()}
      onClickNewAuthor={vi.fn()}
      onClearSearch={vi.fn()}
      sorting={sorting}
      onSortingChange={setSorting}
    />
  );
}

describe("DataTable", () => {
  it("mantém a ordem recebida mesmo com ordenação por nome", () => {
    renderTable();

    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.textContent);

    expect(names[0]).toContain("Zélia");
    expect(names[1]).toContain("Ana");
    expect(screen.getByRole("columnheader", { name: "Autor" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  });

  it("pede a nova ordenação ao clicar no cabeçalho e ignora a coluna de ações", async () => {
    const user = userEvent.setup();
    const onSortingChange = renderTable();

    await user.click(screen.getByRole("columnheader", { name: "Autor" }));
    expect(onSortingChange).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("columnheader", { name: "Ações" }));
    expect(onSortingChange).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("columnheader", { name: "Ações" }),
    ).not.toHaveAttribute("aria-sort");
  });

  it("mantém uma coluna ordenada depois do ciclo de cliques", async () => {
    const user = userEvent.setup();
    render(<StatefulTable />);

    const nameHeader = screen.getByRole("columnheader", { name: "Autor" });
    await user.click(nameHeader);
    expect(nameHeader).toHaveAttribute("aria-sort", "descending");

    await user.click(nameHeader);
    expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
  });

  it("troca a coluna ordenada no shift-click em vez de acumular outra", async () => {
    const user = userEvent.setup();
    render(<StatefulTable />);

    await user.keyboard("{Shift>}");
    await user.click(screen.getByRole("columnheader", { name: "Criado em" }));
    await user.keyboard("{/Shift}");

    expect(screen.getByRole("columnheader", { name: "Autor" })).toHaveAttribute(
      "aria-sort",
      "none",
    );
    expect(
      screen.getByRole("columnheader", { name: "Criado em" }),
    ).toHaveAttribute("aria-sort", "ascending");
  });
});
