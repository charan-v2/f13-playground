import type { StyleProfile } from "@/lib/styles/profiles";

const STORAGE_KEY = "f13-playground-custom-style-profiles";

export function loadCustomStyleProfiles(): StyleProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StyleProfile =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        Array.isArray(item.colorPalette)
    );
  } catch {
    return [];
  }
}

export function saveCustomStyleProfile(profile: StyleProfile): StyleProfile[] {
  const existing = loadCustomStyleProfiles();
  const normalized: StyleProfile = {
    ...profile,
    isBuiltIn: false,
  };
  const next = [
    normalized,
    ...existing.filter((item) => item.id !== normalized.id),
  ];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function deleteCustomStyleProfile(id: string): StyleProfile[] {
  const next = loadCustomStyleProfiles().filter((item) => item.id !== id);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
