"use client";

import { doc, type Firestore, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";

/** Live value of one account document, with whether it came from the cache. */
export function useAccountDocument<T>(database: Firestore, path: string) {
  const [state, setState] = useState<{
    path: string;
    value?: T;
    cached: boolean;
    failed?: boolean;
  }>();
  useEffect(
    () =>
      onSnapshot(
        doc(database, path),
        { includeMetadataChanges: true },
        (snap) =>
          setState({
            path,
            value: snap.data() as T | undefined,
            cached: snap.metadata.fromCache,
          }),
        () => setState({ path, cached: false, failed: true }),
      ),
    [database, path],
  );
  return state?.path === path ? state : undefined;
}
