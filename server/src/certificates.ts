import { Router } from "express";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { EXAM_DAY } from "@python-mastery/contracts";
import { asyncRoute, currentUser, HttpError, requireUser } from "./http.js";
import { adminClient } from "./supabase.js";

interface CertificateRecord {
  certificate_code: string;
  user_id: string;
  issued_at: string;
  exam_results: Array<{ score: number; passed: boolean }>;
}

function certificateHolderName(...candidates: unknown[]) {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const safeName = candidate
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100);
    if (safeName) return safeName;
  }
  return "Python Mastery Learner";
}

async function findCertificate(certificateId: string) {
  const { data, error } = await adminClient
    .from("certificates")
    .select("certificate_code,user_id,issued_at,exam_results!inner(score,passed)")
    .eq("certificate_code", certificateId)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not verify this certificate.");
  if (!data) return null;

  const record = data as CertificateRecord;
  const examResult = record.exam_results[0];
  if (!examResult?.passed) return null;
  const [{ data: profile, error: profileError }, { data: userResult, error: userError }] = await Promise.all([
    adminClient.from("profiles").select("display_name").eq("user_id", record.user_id).maybeSingle(),
    adminClient.auth.admin.getUserById(record.user_id),
  ]);
  if (profileError || userError || !userResult.user) {
    throw new HttpError(500, "Could not load certificate holder information.");
  }
  const studentName = certificateHolderName(
    profile?.display_name,
    userResult.user.user_metadata?.full_name,
    userResult.user.email?.split("@")[0],
  );
  return {
    certificateId: record.certificate_code,
    userId: record.user_id,
    studentName,
    score: examResult.score,
    issuedAt: record.issued_at,
  };
}

export const verificationRouter = Router();
verificationRouter.get("/:certificateId", asyncRoute(async (req, res) => {
  const certificateId = z.string().regex(/^[A-F0-9]{24}$/i).safeParse(req.params.certificateId);
  if (!certificateId.success) {
    res.json({ verified: false });
    return;
  }
  const certificate = await findCertificate(certificateId.data.toUpperCase());
  if (!certificate) {
    res.json({ verified: false });
    return;
  }
  res.json({
    verified: true,
    certificateId: certificate.certificateId,
    studentName: certificate.studentName,
    score: certificate.score,
    issuedAt: certificate.issuedAt,
  });
}));

export const certificateRouter = Router();
certificateRouter.use(requireUser);
certificateRouter.get("/:certificateId/pdf", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const certificateId = z.string().regex(/^[A-F0-9]{24}$/i).parse(req.params.certificateId);
  const certificate = await findCertificate(certificateId.toUpperCase());
  if (!certificate) throw new HttpError(404, "A passed certificate with this ID was not found.");
  if (certificate.userId !== user.id) {
    const { data: profile, error } = await adminClient
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new HttpError(500, "Could not verify administrator access.");
    if (profile?.role !== "admin") throw new HttpError(403, "You cannot download another learner's certificate.");
  }

  const pdf = await createCertificatePdf(certificate);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="python-mastery-${certificate.certificateId}.pdf"`);
  res.setHeader("Content-Length", pdf.length);
  res.send(pdf);
}));

async function createCertificatePdf(certificate: {
  certificateId: string;
  studentName: string;
  score: number;
  issuedAt: string;
}) {
  const document = new PDFDocument({ size: [900, 640], margin: 0, info: { Title: "Python Mastery Certificate" } });
  const chunks: Buffer[] = [];
  return new Promise<Buffer>((resolve, reject) => {
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);

    document.rect(0, 0, 900, 640).fill("#080d1b");
    document.roundedRect(25, 25, 850, 590, 20).lineWidth(2).stroke("#9478ff");
    document.roundedRect(38, 38, 824, 564, 15).lineWidth(1).stroke("#39c7f5");
    document.fillColor("#a890ff").font("Helvetica-Bold").fontSize(13).text("PYTHON MASTERY", 0, 102, { align: "center", characterSpacing: 4 });
    document.fillColor("#f0edff").font("Helvetica-Bold").fontSize(36).text("CERTIFICATE OF COMPLETION", 75, 156, { align: "center", width: 750 });
    document.fillColor("#a6aec9").font("Helvetica").fontSize(15).text("This certificate is proudly presented to", 0, 228, { align: "center" });
    document.fillColor("#ffffff").font("Helvetica-Bold").fontSize(33).text(certificate.studentName, 75, 270, { align: "center", width: 750, lineBreak: false });
    document.moveTo(260, 320).lineTo(640, 320).lineWidth(1).stroke("#7462ca");
    document.fillColor("#a6aec9").font("Helvetica").fontSize(14).text(`for successfully completing the ${EXAM_DAY}-Day Python Pro Final Examination`, 0, 346, { align: "center" });
    document.fillColor("#56d7ff").font("Helvetica-Bold").fontSize(20).text(`FINAL SCORE  ${certificate.score} / 100`, 0, 393, { align: "center" });
    const issuedDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" })
      .format(new Date(certificate.issuedAt));
    document.fillColor("#c1c7dc").font("Helvetica").fontSize(12).text(`Issued ${issuedDate}`, 0, 453, { align: "center" });
    document.fillColor("#858eac").fontSize(10).text(`Certificate ID  ${certificate.certificateId}`, 0, 508, { align: "center" });
    document.fillColor("#858eac").fontSize(9).text(`Verify at /verify/${certificate.certificateId}`, 0, 530, { align: "center" });
    document.end();
  });
}
