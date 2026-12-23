import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { defaultFilter } from "cmdk";

const EXACT = 3;
const PREFIX = 2;

/**
 * cmdk's fuzzy score, except that a name or alias equal to the search, then
 * one with a word starting with it, ranks above any scattered match. Fuzzy
 * alone ranks "racer" as Coral first: its letters run across Coral's keywords
 * ("cor-a-l shell c-olor body app-e-a-r-ance").
 */
export function menuFilter(value: string, search: string, keywords: string[] = []) {
  const query = search.trim().toLowerCase();
  const fuzzy = defaultFilter(value, search, keywords);
  if (!query) return fuzzy;
  const names = [value, ...keywords].map((name) => name.toLowerCase());
  if (names.includes(query)) return EXACT;
  if (names.some((name) => name.split(/[\s-]+/).some((word) => word.startsWith(query))))
    return PREFIX + fuzzy;
  return fuzzy;
}

type ItemProps = { value?: string; keywords?: string[] };
type GroupProps = { children?: ReactNode };

const bestScore = (group: ReactElement<GroupProps>, search: string) =>
  Math.max(
    0,
    ...Children.toArray(group.props.children)
      .filter(isValidElement<ItemProps>)
      .map(({ props }) => (props.value ? menuFilter(props.value, search, props.keywords) : 0)),
  );

/**
 * Groups ordered by their best match, most relevant first. cmdk 1.1.1 means
 * to do this itself, but looks groups up by the wrong attribute, so they
 * always keep their written order.
 */
export function rankGroups(groups: ReactNode, search: string) {
  const list = Children.toArray(groups).filter(isValidElement<GroupProps>);
  if (!search.trim()) return list;
  const scores = new Map(list.map((group) => [group, bestScore(group, search)]));
  return list.toSorted((a, b) => scores.get(b)! - scores.get(a)!);
}
