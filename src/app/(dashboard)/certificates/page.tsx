import { getSession } from "@/lib/auth";
import {
  getCertificateProgress,
  getCertificateApprovals,
  getMyCertificate,
  getAllCourses,
} from "@/lib/data";
import { CertificateClient } from "@/components/certificates/certificate-client";
import { CertificateApprovals } from "@/components/certificates/certificate-approvals";

export default async function CertificatesPage() {
  const session = await getSession();
  if (!session) return null;

  const isStaff = session.role === "admin" || session.role === "trainer";

  if (isStaff) {
    const [rows, courses] = await Promise.all([getCertificateApprovals(), getAllCourses()]);
    return (
      <div className="space-y-6">
        <p className="text-zinc-400">
          Approve who receives a certificate — a student cannot download one until you do
        </p>
        <CertificateApprovals
          rows={rows}
          courseTitle={courses[0]?.title ?? "AI-Automation Course"}
        />
      </div>
    );
  }

  const [{ requirements, allMet }, certificate] = await Promise.all([
    getCertificateProgress(session.id),
    getMyCertificate(session.id),
  ]);

  return (
    <CertificateClient
      studentName={session.name}
      requirements={requirements}
      allMet={allMet}
      certificate={certificate}
    />
  );
}
