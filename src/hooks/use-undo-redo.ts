"use client";

import { useCallback, useState } from "react";

interface UndoRedoState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function useUndoRedo<T>(initialValue: T, maxHistory = 60) {
  const [state, setState] = useState<UndoRedoState<T>>({
    past: [],
    present: initialValue,
    future: [],
  });

  const set = useCallback(
    (next: T | ((current: T) => T)) => {
      setState((prev) => {
        const nextVal =
          typeof next === "function"
            ? (next as (current: T) => T)(prev.present)
            : next;
        if (Object.is(nextVal, prev.present)) return prev;
        const past = [...prev.past, prev.present].slice(-maxHistory);
        return {
          past,
          present: nextVal,
          future: [],
        };
      });
    },
    [maxHistory]
  );

  const reset = useCallback((value: T) => {
    setState({
      past: [],
      present: value,
      future: [],
    });
  }, []);

  const undo = useCallback(() => {
    setState((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  return {
    value: state.present,
    set,
    reset,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    historyLength: state.past.length,
  };
}
