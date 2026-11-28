"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { EMPTY_FILTERS, filtersToQuery, parseFilters, type Filters } from "@/lib/filter";

/** 絞り込みの条件を URL のクエリに持つ(共有・戻る操作で条件が残るように) */
export function useFilters(): [Filters, (next: Filters) => void, () => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(params), [params]);

  const setFilters = useCallback(
    (next: Filters) => {
      const q = filtersToQuery(next);
      // 選択中の場所(?p=)は残す
      const p = params.get("p");
      const qs = [q, p ? `p=${encodeURIComponent(p)}` : ""].filter(Boolean).join("&");
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );
  const reset = useCallback(() => setFilters(EMPTY_FILTERS), [setFilters]);
  return [filters, setFilters, reset];
}
