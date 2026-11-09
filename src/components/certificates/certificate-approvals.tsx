"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utils";
import { CheckCircle2, Clock, Eye, GraduationCap, XCircle } from "lucide-react";
import { certificateHtml } from "@/components/certificates/certificate-template";

type Requirement = { label: string; met: boolean; detail?: string };

export type ApprovalRow = {
  id: string;
  name: string;
  email: string;
  batchName: string | null;
  requirements: Requirement[];
  eligible: boolean;
  approved: boolean;
  issuedAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
};

/**
 * The approval screen: who gets a certificate and who does not.
 *
 * Eligibility and approval are shown separately on purpose — a student can
 * qualify and still be held back, and an admin can approve someone who falls
 * short if they decide to. The decision stays with a person.
 */
export function CertificateApprovals({
  rows,
  courseTitle,
}: {
  rows: ApprovalRow[];
  courseTitle: string;
}) {
  const approved = rows.filter((r) => r.approved).length;
  const waiting = rows.filter((r) => r.eligible && !r.approved).length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="tile-mint">
          <CardContent className="p-5">
            <p className="text-sm opacity-soft">Approved</p>
            <p className="font-display mt-1 text-3xl font-bold tabular-nums">{approved}</p>
          </CardContent>
        </Card>
        <Card className="tile-amber">
          <CardContent className="p-5">
            <p className="text-sm opacity-soft">Eligible, awaiting approval</p>
            <p className="font-display mt-1 text-3xl font-bold tabular-nums">{waiting}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-zinc-400">Students</p>
            <p className="font-display mt-1 text-3xl font-bold tabular-nums text-zinc-100">
              {rows.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <ApprovalCard key={row.id} row={row} courseTitle={courseTitle} />
        ))}
      </div>
    </div>
  );
}

function ApprovalCard({ row, courseTitle }: { row: ApprovalRow; courseTitle: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [periodStart, setPeriodStart] = useState(row.periodStart ?? "");
  const [periodEnd, setPeriodEnd] = useState(row.periodEnd ?? "");

  const met = row.requirements.filter((r) => r.met).length;

  async function approve() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: row.id, periodStart, periodEnd }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to approve");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function revoke() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/certificates?userId=${encodeURIComponent(row.id)}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (!res.ok) {
      setError("Failed to withdraw");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  function preview() {
    const html = certificateHtml({
      studentName: row.name,
      courseTitle,
      periodStart: periodStart || row.periodStart,
      periodEnd: periodEnd || row.periodEnd,
      logoUrl: `${window.location.origin}/techticks-logo.png`,
    });
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  }

  return (
    <>
      <Card
        onClick={() => setOpen(true)}
        className="group cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:border-[var(--accent)]/40 hover:shadow-[var(--shadow-pop)]"
      >
        <CardContent className="flex h-full flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-semibold text-zinc-100 transition-colors group-hover:text-[var(--accent)]">
                {row.name}
              </p>
              <p className="truncate text-xs text-zinc-500">{row.email}</p>
            </div>
            {row.approved ? (
              <Badge variant="success">Approved</Badge>
            ) : row.eligible ? (
              <Badge variant="warning">Eligible</Badge>
            ) : (
              <Badge variant="default">Not eligible</Badge>
            )}
          </div>

          <p className="text-xs text-zinc-500">
            {met}/{row.requirements.length} requirements
            {row.batchName && ` · ${row.batchName}`}
            {row.approved && row.issuedAt && ` · issued ${formatDate(row.issuedAt)}`}
          </p>
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={row.name} description={row.email}>
        <div className="space-y-4">
          <ul className="space-y-2">
            {row.requirements.map((r) => (
              <li key={r.label} className="flex items-start gap-2.5 text-sm">
                <span
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
                    r.met ? "bg-emerald-500 text-white" : "bg-red-500/15 text-red-500"
                  )}
                >
                  {r.met ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                </span>
                <span className="min-w-0">
                  <span className={r.met ? "text-zinc-300" : "text-zinc-400"}>{r.label}</span>
                  {r.detail && <span className="block text-xs text-zinc-500">{r.detail}</span>}
                </span>
              </li>
            ))}
          </ul>

          {!row.eligible && !row.approved && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
              This student has not met every requirement. You can still approve it if you decide to
              — the choice is yours, not the checklist&apos;s.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Course start</Label>
              <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Course end</Label>
              <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-zinc-500">
            Printed on the certificate as &quot;completed during the period from … to …&quot;. Leave
            blank to omit that sentence.
          </p>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={preview}>
              <Eye className="h-4 w-4" /> Preview
            </Button>
            {row.approved ? (
              <Button
                type="button"
                onClick={revoke}
                disabled={busy}
                className="bg-red-600 hover:bg-red-500"
              >
                {busy ? "Withdrawing…" : "Withdraw approval"}
              </Button>
            ) : (
              <Button type="button" onClick={approve} disabled={busy}>
                <GraduationCap className="h-4 w-4" />
                {busy ? "Approving…" : "Approve certificate"}
              </Button>
            )}
          </div>

          {row.approved && (
            <p className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Clock className="h-3 w-3" /> Withdrawing removes the student&apos;s download
              immediately.
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
