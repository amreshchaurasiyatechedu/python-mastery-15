import { useEffect, useState } from "react";
import { publicApi } from "./lib/api";

interface VerificationRecord {
  verified: boolean;
  certificateId?: string;
  studentName?: string;
  score?: number;
  issuedAt?: string;
}

export default function CertificateVerification({ certificateId }: { certificateId: string }) {
  const [record, setRecord] = useState<VerificationRecord | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void publicApi<VerificationRecord>(`/verify/${encodeURIComponent(certificateId)}`)
      .then((result) => { if (active) setRecord(result); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Certificate verification is unavailable.");
      });
    return () => { active = false; };
  }, [certificateId]);

  return (
    <div className="app-shell verification-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">Py</span>
          <span>python<span className="brand-light">mastery</span></span>
        </a>
        <span className="eyebrow">PUBLIC CERTIFICATE CHECK</span>
      </header>
      <main className="verification-main">
        <section className="glass-card verification-card" aria-live="polite">
          {!record && !error ? (
            <div className="empty-state"><div className="loading-orb small-orb" /><p>Checking certificate records…</p></div>
          ) : error ? (
            <>
              <span className="result-mark result-retry">!</span>
              <h1>Verification unavailable</h1>
              <p>{error}</p>
            </>
          ) : record?.verified ? (
            <>
              <span className="result-mark result-pass">✓</span>
              <span className="eyebrow">AUTHENTIC CERTIFICATE</span>
              <h1>Certificate verified</h1>
              <p>This certificate was issued by Python Mastery.</p>
              <dl className="verification-facts">
                <div><dt>Certificate holder</dt><dd>{record.studentName}</dd></div>
                <div><dt>Final exam score</dt><dd>{record.score} / 100</dd></div>
                <div><dt>Date issued</dt><dd>{record.issuedAt ? new Date(record.issuedAt).toLocaleDateString() : "—"}</dd></div>
                <div><dt>Certificate ID</dt><dd>{record.certificateId}</dd></div>
              </dl>
            </>
          ) : (
            <>
              <span className="result-mark result-retry">×</span>
              <span className="eyebrow">CERTIFICATE NOT FOUND</span>
              <h1>Could not verify</h1>
              <p>No passed-exam certificate matches this ID.</p>
              <code>{certificateId}</code>
            </>
          )}
          <a className="secondary-button verification-home" href="/">Return to Python Mastery</a>
        </section>
      </main>
      <footer className="site-footer"><span>Python Mastery · Certificate verification</span></footer>
    </div>
  );
}
