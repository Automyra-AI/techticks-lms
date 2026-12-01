"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Layers, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { UNASSIGNED } from "@/lib/batch-shared";

export type BatchOption = { id: string | null; name: string; studentCount: number };

/**
 * Which batch the portal is showing, for trainers and admins.
 *
 * The whole portal follows this one control — dashboard, assignments,
 * attendance, resources, users and the rest all narrow to the batch picked
 * here, so there is no way to see two cohorts' data mixed together.
 */
export function BatchSwitcher({
  options,
  activeId,
}: {
  options: BatchOption[];
  activeId: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [switching, setSwitching] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (options.length === 0) return null;

  const active = options.find((o) => o.id === activeId) ?? options[0];

  async function choose(id: string | null) {
    const key = id ?? UNASSIGNED;
    setSwitching(key);
    const res = await fetch("/api/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: key }),
    });
    setSwitching(null);
    setOpen(false);
    if (res.ok) startTransition(() => router.refresh());
  }

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "flex h-10 items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-sunk)] px-3 text-left transition-colors hover:border-[var(--accent)]/40",
          pending && "opacity-60"
        )}
      >
        <Layers className="h-4 w-4 shrink-0 text-[var(--accent)]" />
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block truncate text-[13px] font-semibold text-zinc-100">
            {active?.name ?? "No batch"}
          </span>
          <span className="block text-[11px] text-zinc-500">
            {active?.studentCount ?? 0} student{active?.studentCount === 1 ? "" : "s"}
          </span>
        </span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-pop)]"
        >
          <p className="border-b border-[var(--line)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Showing data for
          </p>
          <ul className="max-h-72 overflow-y-auto py-1">
            {options.map((o) => {
              const key = o.id ?? UNASSIGNED;
              const current = o.id === active?.id;
              return (
                <li key={key}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={current}
                    disabled={switching !== null}
                    onClick={() => choose(o.id)}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-sunk)]",
                      current ? "text-[var(--accent)]" : "text-zinc-300"
                    )}
                  >
                    <Check className={cn("h-4 w-4 shrink-0", current ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1 truncate">{o.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-zinc-500">
                      {switching === key ? "…" : o.studentCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Link
            href="/batches"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 border-t border-[var(--line)] px-3 py-2.5 text-sm text-zinc-400 transition-colors hover:bg-[var(--surface-sunk)] hover:text-zinc-200"
          >
            <Settings2 className="h-4 w-4" /> Manage batches
          </Link>
        </div>
      )}
    </div>
  );
}
