const getGmailConfig = () => ({
  user: process.env.GMAIL_USER?.trim() ?? '',
  password: process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '') ?? '',
});

const isEmailConfigured = () => {
  const { user, password } = getGmailConfig();
  return Boolean(user && password);
};

const createTransport = () => {
  const { user, password } = getGmailConfig();
  if (!user || !password) {
    throw new Error('Email pemulihan belum dikonfigurasi. Isi GMAIL_USER dan GMAIL_APP_PASSWORD di server/.env.');
  }

  const nodemailer = require('nodemailer');
  return {
    user,
    transporter: nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass: password },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    }),
  };
};

const sendPasswordResetEmail = async (recipient, token) => {
  const { user, transporter } = createTransport();
  const resetUrl = `${(process.env.WEB_APP_URL || 'http://localhost:5173').replace(/\/$/, '')}/?reset=${encodeURIComponent(token)}`;
  await transporter.sendMail({
    from: `BeYou Aja <${user}>`,
    to: recipient,
    subject: 'Tautan reset kata sandi BeYou Aja',
    text: `Gunakan tautan ini untuk membuat kata sandi baru (berlaku 15 menit): ${resetUrl}\nJika bukan kamu yang meminta, abaikan email ini.`,
    html: `<p>Gunakan tombol berikut untuk membuat kata sandi baru. Tautan berlaku 15 menit.</p><p><a href="${resetUrl}">Buat kata sandi baru</a></p><p>Jika bukan kamu yang meminta, abaikan email ini.</p>`,
  });
};

const verifyEmailConnection = async () => {
  const { transporter } = createTransport();
  await transporter.verify();
};

module.exports = { sendPasswordResetEmail, isEmailConfigured, verifyEmailConnection };