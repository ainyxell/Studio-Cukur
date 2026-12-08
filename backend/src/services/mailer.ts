import nodemailer from 'nodemailer';

const resendApiKey =
  process.env.RESEND_API_KEY ||
  (process.env.SMTP_HOST?.includes('resend') || process.env.SMTP_PASS?.startsWith('re_')
    ? process.env.SMTP_PASS
    : '');

const transporter = resendApiKey
  ? null
  : nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

async function sendMail(payload: { to: string; subject: string; text: string; html: string }): Promise<void> {
  if (resendApiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [payload.to],
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Resend HTTP API error (${res.status}): ${detail}`);
    }
    return;
  }

  await transporter!.sendMail({
    from: process.env.MAIL_FROM,
    ...payload,
  });
}

export async function sendResetEmail(to: string, resetLink: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Reset password akun Studio Cukur',
    text: `Klik tautan berikut untuk mengatur ulang password (berlaku 30 menit):\n${resetLink}\n\nAbaikan email ini jika kamu tidak memintanya.`,
    html: `<p>Klik tautan berikut untuk mengatur ulang password (berlaku 30 menit):</p><p><a href="${resetLink}">${resetLink}</a></p><p>Abaikan email ini jika kamu tidak memintanya.</p>`,
  });
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function sendInviteEmail(to: string, nama: string, link: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Undangan admin Studio Cukur: atur password akunmu',
    text: `Halo ${nama},\n\nAkun admin Studio Cukur sudah dibuat untukmu. Klik tautan berikut untuk menentukan passwordmu (berlaku 24 jam):\n${link}\n\nSetelah itu kamu bisa login memakai email ini. Abaikan email ini jika kamu tidak merasa diundang.`,
    html: `<p>Halo ${escapeHtml(nama)},</p><p>Akun admin Studio Cukur sudah dibuat untukmu. Klik tautan berikut untuk menentukan passwordmu (berlaku 24 jam):</p><p><a href="${link}">${link}</a></p><p>Setelah itu kamu bisa login memakai email ini. Abaikan email ini jika kamu tidak merasa diundang.</p>`,
  });
}

export async function sendAdminResetEmail(to: string, nama: string, link: string): Promise<void> {
  await sendMail({
    to,
    subject: 'Reset password akun admin Studio Cukur',
    text: `Halo ${nama},\n\nSuperAdmin telah meminta pengaturan ulang password untuk akun admin Anda. Klik tautan berikut untuk mengatur password baru (berlaku 60 menit):\n${link}\n\nAbaikan email ini jika Anda tidak merasa memintanya.`,
    html: `<p>Halo ${escapeHtml(nama)},</p><p>SuperAdmin telah meminta pengaturan ulang password untuk akun admin Anda. Klik tautan berikut untuk mengatur password baru (berlaku 60 menit):</p><p><a href="${link}">${link}</a></p><p>Abaikan email ini jika Anda tidak merasa memintanya.</p>`,
  });
}
