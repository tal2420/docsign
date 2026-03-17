export async function sendSigningInvitation(
  to: string,
  documentTitle: string,
  signingUrl: string,
  senderName: string
) {
  const subject = `${senderName} has invited you to sign "${documentTitle}"`;
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>You've been invited to sign a document</h2>
      <p><strong>${senderName}</strong> has invited you to sign the document "<strong>${documentTitle}</strong>".</p>
      <p>
        <a href="${signingUrl}" style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px;">
          Review &amp; Sign Document
        </a>
      </p>
      <p style="color: #666; font-size: 14px;">Or copy this link: ${signingUrl}</p>
    </div>
  `;

  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "DocSign <noreply@example.com>",
        to: [to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("Resend API error:", res.status, err);
      throw new Error(`Resend API error: ${res.status} ${err}`);
    }

    const data = await res.json();
    console.log(`Email sent to ${to} via Resend (id: ${data.id})`);
    return;
  }

  // Fallback: log to console in dev
  console.log("\nNo RESEND_API_KEY set. Email not sent.");
  console.log(`  To: ${to}`);
  console.log(`  Subject: ${subject}`);
  console.log(`  Signing URL: ${signingUrl}\n`);
}
