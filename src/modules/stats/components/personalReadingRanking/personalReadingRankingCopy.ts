import type { PersonalReadingRankingKind } from "@/modules/stats/types/stats.types";

import type { PersonalReadingRankingCopy } from "./types/personalReadingRanking.types";

export const PERSONAL_READING_RANKING_COPY: Record<
  PersonalReadingRankingKind,
  PersonalReadingRankingCopy
> = {
  author: {
    title: "Ranking de autores",
    description:
      "Autores dos livros que você concluiu (com data de término). A ordem considera o número de páginas; use os filtros para período e critério de ordenação. A lista mostra até 5 por vez.",
    nameColumn: "Autor",
    empty:
      "Nenhum autor no ranking. Ele aparece quando você conclui livros no período.",
    countSingular: "autor",
    countPlural: "autores",
    headingId: "author-ranking-heading",
  },
  genre: {
    title: "Ranking de gêneros",
    description:
      "Gêneros dos livros que você concluiu (com data de término). A ordem considera o número de páginas; use os filtros para período e critério de ordenação. A lista mostra até 5 por vez.",
    nameColumn: "Gênero",
    empty:
      "Nenhum gênero no ranking. Ele aparece quando você conclui livros no período.",
    countSingular: "gênero",
    countPlural: "gêneros",
    headingId: "genre-ranking-heading",
  },
};
