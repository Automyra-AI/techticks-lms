import { getSession } from "@/lib/auth";
import {
  getCertificateProgress,
  getCertificateApprovals,
  getMyCertificate,
  getCertificateSettings,
} from "@/lib/data";
import { CertificateClient } from "@/components/certificates/certificate-client";
import { CertificateApprovals } from "@/components/certificates/certificate-approvals";

export default async function CertificatesPage() {
  const session = await getSession();
  if (!session) return null;

  const isStaff = session.role === "admin" || session.role === "trainer";

  if (isStaff) {
    const [rows, settings] = await Promise.all([
      getCertificateApprovals(),
      getCertificateSettings(),
    ]);
    return (
      <div className="space-y-6">
        <p className="text-zinc-400">
          Approve who receives a certificate — a student cannot download one until you do
        </p>
        <CertificateApprovals rows={rows} settings={settings} />
      </div>
    );
  }

  const [{ requirements, allMet }, certificate, settings] = await Promise.all([
    getCertificateProgress(session.id),
    getMyCertificate(session.id),
    getCertificateSettings(),
  ]);

  return (
    <CertificateClient
      studentName={session.name}
      requirements={requirements}
      allMet={allMet}
      certificate={certificate}
      settings={settings}
    />
  );
}
