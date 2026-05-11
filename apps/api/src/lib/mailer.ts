import nodemailer from "nodemailer";

const host = process.env.SMTP_HOST ?? "localhost";
const port = Number(process.env.SMTP_PORT ?? 1025);
const from = process.env.MAIL_FROM ?? "no-reply@localhost";

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: false,
  tls: { rejectUnauthorized: false },
});

export async function sendOtpEmail(email: string, code: string) {
  await transporter.sendMail({
    from,
    to: email,
    subject: `Seu código: ${code}`,
    text: `Seu código de verificação é ${code}. Ele expira em 5 minutos.`,
    html: `<p>Seu código de verificação é <strong style="font-size:20px">${code}</strong>.</p><p>Ele expira em 5 minutos.</p>`,
  });
}
