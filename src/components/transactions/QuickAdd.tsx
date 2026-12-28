"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

// The add button and the N shortcut belong to the dashboard only: other pages have their own Add buttons,
// so they do not download this either.
const QuickAddSheet = dynamic(() => import("@/components/transactions/QuickAddSheet"), { ssr: false });

export default function QuickAdd() {
  return usePathname() === "/dashboard" ? <QuickAddSheet /> : null;
}
