"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { cn, formatDate } from "@/lib/utils";
import { CheckCircle2, Clock, ExternalLink, GraduationCap, Trash2, Upload, XCircle } from "lucide-react";
import {
  certificateHtml,
  SCRIPT_FONTS,
  DEFAULT_SCRIPT_FONT,
  DEFAULT_COURSE_LABEL,
} from "@/components/certificates/certificate-template";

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
  displayName: string | null;
};

export type CertificateSettings = {
  ceoSignature: string | null;
  instructorSignature: string | null;
  courseLabel: string | null;
  scriptFont: string | null;
};

/** Open the finished certificate in its own tab, ready to print. */
function openInTab(html: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

/**
 * The approval screen: who gets a certificate and who does not.
 *
 * Eligibility and approval are shown separately on purpose — a student can
 * qualify and still be held back, and an admin can approve someone who falls
 * short if they decide to. The decision stays with a person.
 */
export function CertificateApprovals({
  rows,
  settings,
}: {
  rows: ApprovalRow[];
  settings: CertificateSettings;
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

      <CertificateSetup settings={settings} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <ApprovalCard key={row.id} row={row} settings={settings} />
        ))}
      </div>
    </div>
  );
}

/**
 * Signatures and the printed course name. These are the same on every
 * certificate, so they are set once here rather than on each approval.
 */
function CertificateSetup({ settings }: { settings: CertificateSettings }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [courseLabel, setCourseLabel] = useState(settings.courseLabel ?? DEFAULT_COURSE_LABEL);
  const [scriptFont, setScriptFont] = useState(settings.scriptFont ?? DEFAULT_SCRIPT_FONT);

  async function save(patch: Record<string, string | null>) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/certificates/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Could not save");
      return;
    }
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Certificate setup</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Course name as printed</Label>
            <Input
              value={courseLabel}
              onChange={(e) => setCourseLabel(e.target.value)}
              onBlur={() => courseLabel !== (settings.courseLabel ?? DEFAULT_COURSE_LABEL) && save({ courseLabel })}
              placeholder={DEFAULT_COURSE_LABEL}
            />
          </div>
          <div className="space-y-2">
            <Label>Handwriting for the name</Label>
            <select
              value={scriptFont}
              onChange={(e) => {
                setScriptFont(e.target.value);
                save({ scriptFont: e.target.value });
              }}
              className="h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-sunk)] px-3 text-sm text-zinc-200"
            >
              {SCRIPT_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <SignatureField
            label="CEO signature"
            value={settings.ceoSignature}
            busy={busy}
            onChange={(v) => save({ ceoSignature: v })}
          />
          <SignatureField
            label="Instructor signature"
            value={settings.instructorSignature}
            busy={busy}
            onChange={(v) => save({ instructorSignature: v })}
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        <p className="text-xs text-zinc-500">
          A PNG with a transparent background sits best on the signature line. These appear on
          every certificate.
        </p>
      </CardContent>
    </Card>
  );
}

function SignatureField({
  label,
  value,
  busy,
  onChange,
}: {
  label: string;
  value: string | null;
  busy: boolean;
  onChange: (value: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [tooBig, setTooBig] = useState(false);

  function pick(file: File | undefined) {
    if (!file) return;
    setTooBig(false);
    if (file.size > 500 * 1024) {
      setTooBig(true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface-sunk)] p-3">
        <span className="flex h-12 flex-1 items-center justify-center overflow-hidden rounded bg-white">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="max-h-11 w-auto object-contain" />
          ) : (
            <span className="text-xs text-zinc-400">No signature yet</span>
          )}
        </span>
        <div className="flex flex-col gap-1.5">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="h-8 px-2.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5" /> Upload
          </Button>
          {value && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => onChange(null)}
              className="h-8 px-2.5 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>
      {tooBig && <p className="text-xs text-red-400">Keep the image under 500 KB.</p>}
    </div>
  );
}

function ApprovalCard({ row, settings }: { row: ApprovalRow; settings: CertificateSettings }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(row.displayName ?? row.name);
  const [periodStart, setPeriodStart] = useState(row.periodStart ?? "");
  const [periodEnd, setPeriodEnd] = useState(row.periodEnd ?? "");

  const met = row.requirements.filter((r) => r.met).length;

  // The preview is the real template, so what is on screen is what prints.
  const html = useMemo(
    () =>
      certificateHtml({
        studentName: name.trim() || row.name,
        courseLabel: settings.courseLabel,
        periodStart,
        periodEnd,
        scriptFont: settings.scriptFont,
        ceoSignature: settings.ceoSignature,
        instructorSignature: settings.instructorSignature,
        baseUrl: typeof window === "undefined" ? "" : window.location.origin,
        compact: true,
      }),
    [name, row.name, periodStart, periodEnd, settings]
  );

  async function approve() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: row.id, periodStart, periodEnd, displayName: name.trim() }),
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
                {row.displayName ?? row.name}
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

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={row.name}
        description={row.email}
        className="max-w-5xl"
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Live preview — edits on the right show here immediately. */}
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white">
              <iframe
                title="Certificate preview"
                srcDoc={html}
                className="block h-full w-full"
                style={{ aspectRatio: "2000 / 1414" }}
              />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-500">
                This is the certificate itself — what you see is what prints.
              </p>
              <Button
                type="button"
                variant="secondary"
                className="h-8 px-2.5 text-xs"
                onClick={() => openInTab(html)}
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open full size
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name on certificate</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={row.name}
              />
              {name.trim() !== row.name && (
                <p className="text-xs text-zinc-500">
                  Account name is {row.name} — only the certificate changes.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Course start</Label>
                <Input
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Course end</Label>
                <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-zinc-500">
              Leave the dates blank to drop the &quot;completed during the period…&quot; sentence.
            </p>

            <ul className="space-y-2 border-t border-[var(--line)] pt-4">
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
                This student has not met every requirement. You can still approve it if you decide
                to — the choice is yours, not the checklist&apos;s.
              </p>
            )}

            {error && <p className="text-sm text-red-400">{error}</p>}

            <div className="flex flex-wrap justify-end gap-2">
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
              <>
                <Button type="button" variant="secondary" onClick={approve} disabled={busy}>
                  Save changes
                </Button>
                <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <Clock className="h-3 w-3" /> Withdrawing removes the student&apos;s download
                  immediately.
                </p>
              </>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
