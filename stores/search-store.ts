import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface RecentSearch {
  symbol: string;
  name: string;
  type: "stock" | "crypto";
}

interface SearchState {
  recentSearches: RecentSearch[];
  addRecentSearch: (item: RecentSearch) => void;
  clearRecentSearches: () => void;
}

const MAX_RECENT = 10;

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      recentSearches: [],
      addRecentSearch: (item) =>
        set((state) => {
          const filtered = state.recentSearches.filter(
            (s) => !(s.symbol === item.symbol && s.type === item.type)
          );
          return {
            recentSearches: [item, ...filtered].slice(0, MAX_RECENT),
          };
        }),
      clearRecentSearches: () => set({ recentSearches: [] }),
    }),
    {
      name: "search-store",
    }
  )
);
