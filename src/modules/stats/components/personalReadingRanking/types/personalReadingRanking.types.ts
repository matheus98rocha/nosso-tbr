import type {
  PersonalReadingRankingEntry,
  PersonalReadingRankingKind,
  ReadingRankingMetric,
} from "@/modules/stats/types/stats.types";

export type PersonalReadingRankingSectionProps = {
  kind: PersonalReadingRankingKind;
};

export type PersonalReadingRankingTableProps = {
  rows: PersonalReadingRankingEntry[];
  metric: ReadingRankingMetric;
  nameColumn: string;
  ariaLabel: string;
};

export type PersonalReadingRankingCopy = {
  title: string;
  description: string;
  nameColumn: string;
  empty: string;
  countSingular: string;
  countPlural: string;
  headingId: string;
};
