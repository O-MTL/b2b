import { Resend } from "resend";

export interface EmailData {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

function resolveFromAddress(customFrom?: string): string {
  const raw = (customFrom || process.env.EMAIL_FROM || "").trim();
  if (!raw) {
    return "B2B Wholesale <orders@yourdomain.com>";
  }
  if (raw.includes("@")) {
    return raw;
  }
  // Handle bare verified domain like "email.brianmep.com"
  return `B2B Wholesale <pedidos@${raw}>`;
}

export async function sendEmail(data: EmailData) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn("RESEND_API_KEY not configured - email not sent");
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  try {
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from: resolveFromAddress(data.from),
      to: data.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
    });

    if (result.error) {
      console.error("Resend API error:", result.error);
      return { success: false, error: result.error.message || "Resend error" };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error("Email send error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}
