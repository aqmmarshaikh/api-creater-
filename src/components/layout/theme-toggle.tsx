"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "@/context/theme-context";
import { Sun, Moon } from "lucide-react";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = "" }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? theme === "dark" : true;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle Theme"
      className={`flex h-8 w-8 items-center justify-center rounded-md border border-border/80 bg-secondary/30 hover:bg-secondary hover:text-foreground text-muted-foreground transition-colors active:scale-95 cursor-pointer ${className}`}
      title={mounted ? (isDark ? "Switch to Light Mode" : "Switch to Dark Mode") : "Toggle Theme"}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 transition-transform duration-200 hover:rotate-45" />
      ) : (
        <Moon className="h-4 w-4 text-sky-600 transition-transform duration-200 hover:-rotate-12" />
      )}
    </button>
  );
}
