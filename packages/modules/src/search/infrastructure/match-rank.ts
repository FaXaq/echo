import type { DB } from "@echo/db";
import { expressionBuilder, type Expression } from "kysely";

export const MATCH_RANK = { exact: 0, startsWith: 1, wordStartsWith: 2, contains: 3 } as const;

const WORD_BREAKS = "'’-_.";

const eb = expressionBuilder<DB, never>();

const fold = (value: Expression<string | null>) =>
  eb.fn<string>("unaccent", [eb.fn("lower", [value])]);

const startOfWords = (text: Expression<string>) =>
  eb(
    eb.val(" "),
    "||",
    eb.fn<string>("translate", [text, eb.val(WORD_BREAKS), eb.val(" ".repeat(WORD_BREAKS.length))]),
  );

export function matchRank(field: Expression<string | null>, query: string) {
  const text = fold(field);
  const term = fold(eb.val(query));
  const position = eb.fn<number>("strpos", [text, term]);

  return eb
    .case()
    .when(text, "=", term)
    .then(eb.lit(MATCH_RANK.exact))
    .when(position, "=", 1)
    .then(eb.lit(MATCH_RANK.startsWith))
    .when(position, "=", 0)
    .then(null)
    .when(eb.fn<number>("strpos", [startOfWords(text), startOfWords(term)]), ">", 0)
    .then(eb.lit(MATCH_RANK.wordStartsWith))
    .when(position, ">", 0)
    .then(eb.lit(MATCH_RANK.contains))
    .end();
}
