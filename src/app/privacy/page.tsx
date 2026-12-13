export default function PrivacyPolicyPage() {
  return (
    <article className="prose prose-slate mx-auto max-w-3xl dark:prose-invert">
      <h1>Privacy Policy</h1>
      <p>
        RailSeat Alert is an independent passenger assistance service. We collect only the minimum
        information required to monitor your RAC PNR status and send vacancy alerts: your +91 mobile
        number, encrypted PNR, and notification preferences.
      </p>
      <h2>Data Protection & Encryption</h2>
      <ul>
        <li>PNR numbers and passenger names are encrypted at rest using AES-256-GCM.</li>
        <li>We never collect, store, or request your IRCTC password or IRCTC login OTP.</li>
        <li>Audit logs never store raw PNR numbers or OTPs.</li>
      </ul>
      <h2>Data Retention & Deletion</h2>
      <p>
        You may stop monitoring any PNR at any time or permanently delete your account and all
        associated data from the Account Deletion page.
      </p>
    </article>
  );
}
