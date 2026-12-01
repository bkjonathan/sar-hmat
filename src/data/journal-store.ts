"use client";

import { useEffect, useState } from "react";
import {
  emptyJournal,
  type JournalData,
  type Mutation,
} from "@/domain/journal";

const storage = "sarhmat-local-v1";

export function useJournalStore() {
  const [data, setData] = useState<JournalData>(emptyJournal);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      const value = localStorage.getItem(storage);
      if (value) setData({ ...emptyJournal, ...JSON.parse(value) });
    } catch {
      setError("ဒီစက်မှာ သိမ်းထားတာ ဖွင့်မရပါ။");
    }
  }, []);

  function save(mutations: Mutation[]) {
    let next = data;
    for (const mutation of mutations) {
      const items = next[mutation.collection].filter(
        (item) => item.id !== mutation.id,
      );
      next = {
        ...next,
        [mutation.collection]: mutation.value
          ? [...items, mutation.value]
          : items,
      };
    }
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setData(next);
      setError("");
    } catch {
      setError("ဒီစက်မှာ သိမ်းမရပါ။ နေရာလွတ်ရှိမရှိ စစ်ပြီး ထပ်စမ်းပါ။");
    }
  }

  return { data, error, save };
}
