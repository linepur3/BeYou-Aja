const nodemailer = require('nodemailer');
const { dbGet } = require('../helpers/sqlite3_helpers');

const createTransporter = (credentials) => nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: credentials.gmail_user,
    pass: credentials.app_password,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

const getAdminSenderEmail = async () => {
  const admin = await dbGet(
    `SELECT p.email FROM pengguna p
     JOIN pengguna_role pr ON pr.id_pengguna = p.id_pengguna
     JOIN role r ON r.id_role = pr.id_role
     WHERE r.nama_role = 'ADMIN' AND p.email IS NOT NULL AND trim(p.email) != ''
     ORDER BY p.dibuat_pada ASC, p.id_pengguna ASC LIMIT 1`,
  );
  return admin?.email?.trim().toLowerCase() ?? '';
};

const getEmailCredentials = async () => {
  const appPassword = typeof process.env.GMAIL_APP_PASSWORD === 'string'
    ? process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, '')
    : '';
  if (!appPassword) return null;
  if (!/^[a-zA-Z0-9]{16}$/.test(appPassword)) {
    throw new Error('GMAIL_APP_PASSWORD harus berupa App Password Gmail 16 karakter.');
  }

  const senderEmail = await getAdminSenderEmail();
  if (!senderEmail) return null;

  return {
    provider: 'gmail',
    sender_email: senderEmail,
    gmail_user: senderEmail,
    app_password: appPassword,
  };
};

const sendPasswordResetEmail = async (email, token, credentials) => {
  const resetUrl = new URL('/', process.env.WEB_APP_URL || 'http://localhost:5173');
  resetUrl.searchParams.set('reset_token', token);
  await createTransporter(credentials).sendMail({
    from: credentials.sender_email,
    to: [email],
    subject: 'Atur ulang kata sandi BeYou',
    text: `Buka tautan berikut untuk mengatur ulang kata sandi BeYou (berlaku 30 menit): ${resetUrl.toString()}`,
    html: `<p>Gunakan tautan berikut untuk mengatur ulang kata sandi BeYou. Tautan berlaku selama 30 menit.</p><p><a href="${resetUrl.toString()}">Atur ulang kata sandi</a></p><p>Jika Anda tidak meminta reset, abaikan email ini.</p>`,
  });
};

module.exports = {
  getEmailCredentials,
  sendPasswordResetEmail,
};
