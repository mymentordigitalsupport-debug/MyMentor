"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type MemberTheme = "light" | "dark";
const STORAGE_KEY = "mymentor-member-theme";
const ThemeContext = createContext<{ theme: MemberTheme; setTheme: (theme: MemberTheme) => void } | null>(null);

export function MemberThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<MemberTheme>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") setTheme(saved);
    } catch {
      // Keep the default theme if browser storage is unavailable.
    }
  }, []);

  function updateTheme(nextTheme: MemberTheme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // Apply the selected theme for this session even if storage is blocked.
    }
    setTheme(nextTheme);
  }

  return <ThemeContext.Provider value={{ theme, setTheme: updateTheme }}>
    <div className="member-theme-root" data-member-theme={theme}>{children}</div>
  </ThemeContext.Provider>;
}

export function useMemberTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useMemberTheme must be used inside MemberThemeProvider.");
  return context;
}
