"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Modal } from "@/components/ui/Modal";

// The palette body (routes, icons, dialog markup) is split into its own chunk
// and only fetched once the palette is first opened — it lives in the global
// layout but is rarely used, so it should not ship in the initial bundle.
const CommandPaletteDialog = dynamic(
  () => import("./CommandPaletteDialog").then((mod) => mod.CommandPaletteDialog),
  { ssr: false },
);

const SHORTCUTS: Array<{ keys: string; description: string }> = [
  { keys: "?", description: "Show this keyboard cheat sheet" },
  { keys: "Cmd / Ctrl + K", description: "Open the command palette" },
  { keys: "Escape", description: "Close the palette or this dialog" },
  { keys: "↑ / ↓", description: "Move through palette results" },
  { keys: "Enter", description: "Run the selected command" },
];

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.isContentEditable === true
  );
}

/**
 * Lightweight launcher that owns the Cmd/Ctrl+K shortcut and open state, and
 * lazy-loads the heavy CommandPaletteDialog on demand. Also owns the global
 * "?" shortcut that opens the keyboard cheat-sheet overlay.
 */
export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => !open);
        return;
      }
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        setIsHelpOpen(true);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  return (
    <>
      {isOpen && <CommandPaletteDialog onClose={() => setIsOpen(false)} />}
      <Modal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title="Keyboard shortcuts"
        size="sm"
      >
        <ul className="space-y-3">
          {SHORTCUTS.map((shortcut) => (
            <li
              key={shortcut.keys}
              className="flex items-center justify-between gap-4 text-sm"
            >
              <span className="text-zinc-700 dark:text-zinc-300">
                {shortcut.description}
              </span>
              <kbd className="rounded-md border border-zinc-200 bg-zinc-100 px-2 py-1 font-mono text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {shortcut.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
