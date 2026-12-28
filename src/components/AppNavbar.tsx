"use client";

import Bell from "@/components/Bell";
import { CommandButton } from "@/components/CommandPalette";

// Top bar for tablet and desktop: search on the left, notifications on the right.
// On a phone the brand bar takes its place.
export default function AppNavbar() {
  return (
    <header className="appbar">
      <CommandButton />
      <Bell />
    </header>
  );
}
