"use client";

import { useCallback, useEffect, useState } from "react";

type ResolvedScheme = "light" | "dark";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): ResolvedScheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function readStoredScheme(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function applyScheme(stored: string | null): ResolvedScheme {
  const resolved: ResolvedScheme =
    stored === "light" || stored === "dark" ? stored : getSystemScheme();

  if (typeof document !== "undefined") {
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="color-scheme"]'
    );
    if (meta) {
      meta.content =
        stored === "light" || stored === "dark" ? stored : "light dark";
    }
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }
  return resolved;
}

export function useTheme() {
  const [resolvedScheme, setResolvedScheme] = useState<ResolvedScheme>(() =>
    applyScheme(readStoredScheme())
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      setResolvedScheme(applyScheme(readStoredScheme()));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setResolvedScheme(applyScheme(event.newValue));
      }
    };

    media.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      media.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const system = getSystemScheme();
    const target: ResolvedScheme = resolvedScheme === "dark" ? "light" : "dark";
    try {
      if (target === system) {
        localStorage.removeItem(STORAGE_KEY);
        setResolvedScheme(applyScheme(null));
      } else {
        localStorage.setItem(STORAGE_KEY, target);
        setResolvedScheme(applyScheme(target));
      }
    } catch {
      setResolvedScheme(applyScheme(target));
    }
  }, [resolvedScheme]);

  return { resolvedScheme, toggleTheme };
}
