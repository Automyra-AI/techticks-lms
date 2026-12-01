"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utils";
import { GraduationCap, Download, Share2, CheckCircle2, Clock, Lock } from "lucide-react";
import { certificateHtml } from "@/components/certificates/certificate-template";
import type { CertificateSettings } from "@/components/certificates/certificate-approvals";

type Requirement = { label: string; met: boolean; detail?: string };

export type MyCertificate = {
  issuedAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  displayName: string | null;
  courseTitle: string;
};

/**
 * A student's certificate.
 *
 * Meeting the requirements is not enough on its own — nothing is downloadable
 * until an admin approves it, so the page has three states: still working
 * towards it, eligible and awaiting approval, and approved.
 */
export function CertificateClient({
  studentName,
  requirements,
  allMet,
  certificate,
  settings,
}: {
  studentName: string;
  requirements: Requirement[];
  allMet: boolean;
  certificate: MyCertificate | null;
  settings: CertificateSettings;
}) {
  const approved = Boolean(certificate);
  const met = requirements.filter((r) => r.met).length;

  function openCertificate() {
    if (!certificate) return;
    const html = certificateHtml({
      studentName: certificate.displayName ?? studentName,
      courseLabel: settings.courseLabel,
      periodStart: certificate.periodStart,
      periodEnd: certificate.periodEnd,
      scriptFont: settings.scriptFont,
      ceoSignature: settings.ceoSignature,
      instructorSignature: settings.instructorSignature,
      baseUrl: window.location.origin,
    });
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  }

  function shareOnLinkedIn() {
    if (!certificate) return;
    const url = new URL("https://www.linkedin.com/sharing/share-offsite/");
    url.searchParams.set("url", window.location.origin);
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <p className="text-zinc-400">Your certificate of course completion</p>

      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <span
            className={cn(
              "flex h-16 w-16 items-center justify-center rounded-2xl",
              approved ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "bg-[var(--surface-sunk)] text-zinc-500"
            )}
          >
            {approved ? <GraduationCap className="h-8 w-8" /> : <Lock className="h-7 w-7" />}
          </span>

          {approved && certificate ? (
            <>
              <div>
                <p className="font-display text-2xl font-bold text-zinc-100">Certificate approved</p>
                <p className="mt-1 text-sm text-zinc-400">
                  Issued {formatDate(certificate.issuedAt)} · {certificate.courseTitle}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={openCertificate}>
                  <Download className="h-4 w-4" /> Open / print certificate
                </Button>
                <Button variant="secondary" onClick={shareOnLinkedIn}>
                  <Share2 className="h-4 w-4" /> Share on LinkedIn
                </Button>
              </div>
              <p className="text-xs text-zinc-500">
                Opens in a new tab — use your browser&apos;s print dialog to save it as a PDF.
              </p>
            </>
          ) : allMet ? (
            <>
              <div>
                <p className="font-display text-2xl font-bold text-zinc-100">Awaiting approval</p>
                <p className="mt-1 max-w-md text-sm text-zinc-400">
                  You have met every requirement. Your trainer still needs to approve the
                  certificate before it can be issued.
                </p>
              </div>
              <Badge variant="warning">
                <Clock className="mr-1 h-3 w-3" /> With your trainer
              </Badge>
            </>
          ) : (
            <div>
              <p className="font-display text-2xl font-bold text-zinc-100">Not yet earned</p>
              <p className="mt-1 max-w-md text-sm text-zinc-400">
                {met} of {requirements.length} requirements met. Finish the rest and your trainer
                will review it.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Requirements</CardTitle>
          <span className="text-sm font-semibold tabular-nums text-[var(--accent)]">
            {met}/{requirements.length}
          </span>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {requirements.map((r) => (
              <li key={r.label} className="flex items-start gap-3 text-sm">
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                    r.met ? "bg-emerald-500 text-white" : "border border-[var(--line-strong)]"
                  )}
                >
                  {r.met && <CheckCircle2 className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0">
                  <span className={r.met ? "text-zinc-200" : "text-zinc-400"}>{r.label}</span>
                  {r.detail && <span className="block text-xs text-zinc-500">{r.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
