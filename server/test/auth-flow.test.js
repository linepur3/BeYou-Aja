const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

const getAvailablePort = () => new Promise((resolve, reject) => {
  const listener = net.createServer();
  listener.once('error', reject);
  listener.listen(0, '127.0.0.1', () => {
    const { port } = listener.address();
    listener.close((error) => error ? reject(error) : resolve(port));
  });
});

const waitForServer = async (url, child, getOutput) => {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Server berhenti saat startup (exit ${child.exitCode}). ${getOutput()}`);
    }
    try {
      const response = await fetch(`${url}/api/health`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error('Server tidak siap dalam batas waktu.');
};

test('Admin awal wajib setup sekali sebelum login normal', { timeout: 30000 }, async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'beyou-auth-flow-'));
  const sourceServer = path.resolve(__dirname, '..');
  fs.cpSync(path.join(sourceServer, 'src'), path.join(tempDir, 'src'), { recursive: true });
  fs.copyFileSync(path.join(sourceServer, 'server.js'), path.join(tempDir, 'server.js'));
  const mailerStub = path.join(tempDir, 'node_modules', 'nodemailer');
  fs.mkdirSync(mailerStub, { recursive: true });
  fs.writeFileSync(
    path.join(mailerStub, 'index.js'),
    `const fs = require('node:fs');\nmodule.exports = { createTransport: (options) => ({ sendMail: async (message) => { if (fs.existsSync(process.env.TEST_FAIL_MAIL_PATH)) { const error = new Error('test SMTP failure'); error.code = 'EAUTH'; error.responseCode = 535; error.command = 'AUTH PLAIN'; throw error; } fs.writeFileSync(process.env.TEST_VERIFIED_USER_PATH, options.auth.user); fs.writeFileSync(process.env.TEST_VERIFIED_PASSWORD_PATH, options.auth.pass); const url = new URL(message.text.slice(message.text.lastIndexOf('http'))); fs.writeFileSync(process.env.TEST_RESET_TOKEN_PATH, url.searchParams.get('reset_token')); fs.writeFileSync(process.env.TEST_RESET_FROM_PATH, message.from); } }) };\n`,
  );
  const resetTokenPath = path.join(tempDir, 'reset-token.txt');
  const resetFromPath = path.join(tempDir, 'reset-from.txt');
  const failMailPath = path.join(tempDir, 'fail-mail');
  const verifiedUserPath = path.join(tempDir, 'verified-user.txt');
  const verifiedPasswordPath = path.join(tempDir, 'verified-password.txt');
  fs.writeFileSync(
    path.join(tempDir, '.env'),
    'GMAIL_APP_PASSWORD=abcdefghijklmnop\n',
  );

  const port = await getAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let childOutput = '';
  const child = spawn(process.execPath, [path.join(tempDir, 'server.js')], {
    cwd: tempDir,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      NODE_PATH: path.join(sourceServer, 'node_modules'),
      PORT: String(port),
      DATABASE_PATH: path.join(tempDir, 'auth-flow.sqlite'),
      JWT_SECRET: 'test-secret-with-at-least-32-bytes-long',
      GMAIL_APP_PASSWORD: 'abcdefghijklmnop',
      TEST_FAIL_MAIL_PATH: failMailPath,
      TEST_VERIFIED_USER_PATH: verifiedUserPath,
      TEST_VERIFIED_PASSWORD_PATH: verifiedPasswordPath,
      TEST_RESET_TOKEN_PATH: resetTokenPath,
      TEST_RESET_FROM_PATH: resetFromPath,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (data) => { childOutput += data.toString(); });
  child.stderr.on('data', (data) => { childOutput += data.toString(); });

  try {
    await waitForServer(baseUrl, child, () => childOutput);
    const initialLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'Admin', password: 'admin12345' }),
    });
    const initialResult = await initialLogin.json();
    assert.equal(initialLogin.status, 200);
    assert.equal(initialResult.data.requires_initial_setup, true);
    assert.equal(initialResult.data.access_token, undefined);

    const setup = await fetch(`${baseUrl}/api/auth/initial-setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        original_password: 'admin12345',
        username: 'admin-beyou',
        email: 'admin@example.com',
        password: 'PasswordBaru123!',
      }),
    });
    const setupResult = await setup.json();
    assert.equal(setup.status, 200);
    assert.equal(setupResult.data.user.username, 'admin-beyou');
    assert.match(setup.headers.get('set-cookie') ?? '', /beyou_session=/);
    const adminCookie = setup.headers.get('set-cookie').split(';')[0];

    const removedEmailSettings = await fetch(`${baseUrl}/api/auth/email-settings`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(removedEmailSettings.status, 404);

    const repeatSetup = await fetch(`${baseUrl}/api/auth/initial-setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        original_password: 'admin12345',
        username: 'another-admin',
        email: 'another@example.com',
        password: 'AnotherPassword123!',
      }),
    });
    assert.equal(repeatSetup.status, 401);

    const regularLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin-beyou', password: 'PasswordBaru123!' }),
    });
    const regularResult = await regularLogin.json();
    assert.equal(regularLogin.status, 200);
    assert.equal(regularResult.data.requires_initial_setup, undefined);
    assert.equal(regularResult.data.user.email, 'admin@example.com');

    fs.writeFileSync(failMailPath, 'fail');
    let failedReset;
    let failedUnknownReset;
    try {
      failedReset = await fetch(`${baseUrl}/api/auth/password/reset/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@example.com' }),
      });
      failedUnknownReset = await fetch(`${baseUrl}/api/auth/password/reset/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'unknown@example.com' }),
      });
    } finally {
      fs.rmSync(failMailPath, { force: true });
    }
    const failedResetResult = await failedReset.json();
    const failedUnknownResult = await failedUnknownReset.json();
    assert.equal(failedReset.status, 200);
    assert.equal(typeof failedResetResult.message, 'string');
    assert.equal(failedUnknownReset.status, failedReset.status);
    assert.deepEqual(failedUnknownResult, failedResetResult);

    const resetRequest = await fetch(`${baseUrl}/api/auth/password/reset/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com' }),
    });
    const resetRequestResult = await resetRequest.json();
    assert.equal(resetRequest.status, 200);
    assert.equal(resetRequestResult.message.includes('admin@example.com'), false);
    assert.equal(fs.readFileSync(resetFromPath, 'utf8'), 'admin@example.com');
    assert.match(fs.readFileSync(resetTokenPath, 'utf8'), /^[a-f0-9]{64}$/);
    assert.equal(fs.readFileSync(verifiedUserPath, 'utf8'), 'admin@example.com');
    assert.equal(fs.readFileSync(verifiedPasswordPath, 'utf8'), 'abcdefghijklmnop');

    const newSpg = await fetch(`${baseUrl}/api/pengguna`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'spg-user',
        email: 'spg@example.com',
        password: 'SpgPassword123!',
        role: 'SPG',
      }),
    });
    assert.equal(newSpg.status, 201);
    const spgLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'spg-user', password: 'SpgPassword123!' }),
    });
    assert.equal(spgLogin.status, 200);
    const spgCookie = spgLogin.headers.get('set-cookie').split(';')[0];

    const draftWithoutCustomer = await fetch(`${baseUrl}/api/pesanan-sementara`, {
      method: 'POST',
      headers: { Cookie: spgCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [] }),
    });
    const draftWithoutCustomerResult = await draftWithoutCustomer.json();
    assert.equal(draftWithoutCustomer.status, 400);
    assert.equal(draftWithoutCustomerResult.error.code, 'CUSTOMER_REQUIRED');

    const customerResponse = await fetch(`${baseUrl}/api/pelanggan`, {
      method: 'POST',
      headers: { Cookie: spgCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama_pelanggan: 'Pelanggan Draft' }),
    });
    const customerResult = await customerResponse.json();
    assert.equal(customerResponse.status, 201);

    const draftWithCustomer = await fetch(`${baseUrl}/api/pesanan-sementara`, {
      method: 'POST',
      headers: { Cookie: spgCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_pelanggan: customerResult.data.id_pelanggan, items: [] }),
    });
    const draftWithCustomerResult = await draftWithCustomer.json();
    assert.equal(draftWithCustomer.status, 201);
    assert.equal(draftWithCustomerResult.data.id_pelanggan, customerResult.data.id_pelanggan);

    const productImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/9uoAAAAASUVORK5CYII=';
    const productResponse = await fetch(`${baseUrl}/api/produk`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'IMAGE-TEST',
        nama_produk: 'Produk gambar',
        kategori: 'Atasan',
        warna: 'Hitam',
        ukuran: 'M',
        harga_jual: 50000,
        stok: 5,
        gambar_url: productImage,
      }),
    });
    const productResult = await productResponse.json();
    assert.equal(productResponse.status, 201);

    const addedProduct = await fetch(
      `${baseUrl}/api/pesanan-sementara/${draftWithCustomerResult.data.id_pesanan_sementara}/items`,
      {
        method: 'POST',
        headers: { Cookie: spgCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_produk: productResult.data.id_produk, qty: 1 }),
      },
    );
    assert.equal(addedProduct.status, 200);

    const draftDetail = await fetch(
      `${baseUrl}/api/pesanan-sementara/${draftWithCustomerResult.data.id_pesanan_sementara}`,
      { headers: { Cookie: spgCookie } },
    );
    const draftDetailResult = await draftDetail.json();
    assert.equal(draftDetail.status, 200);
    assert.equal(draftDetailResult.data.detail[0].gambar_url, productImage);

    const cashierUser = await fetch(`${baseUrl}/api/pengguna`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'cashier-user',
        email: 'cashier@example.com',
        password: 'CashierPassword123!',
        role: 'KASIR',
      }),
    });
    assert.equal(cashierUser.status, 201);
    const cashierLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'cashier-user', password: 'CashierPassword123!' }),
    });
    assert.equal(cashierLogin.status, 200);
    const cashierCookie = cashierLogin.headers.get('set-cookie').split(';')[0];

    const createProductDraft = async () => {
      const response = await fetch(`${baseUrl}/api/pesanan-sementara`, {
        method: 'POST',
        headers: { Cookie: spgCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_pelanggan: customerResult.data.id_pelanggan,
          items: [{ id_produk: productResult.data.id_produk, qty: 1 }],
        }),
      });
      const result = await response.json();
      assert.equal(response.status, 201);
      return result.data;
    };
    const sendDraftToCashier = async (id) => fetch(
      `${baseUrl}/api/pesanan-sementara/${id}/kirim`,
      { method: 'PUT', headers: { Cookie: spgCookie, 'Content-Type': 'application/json' }, body: '{}' },
    );
    const claimDraft = async (id) => fetch(
      `${baseUrl}/api/pesanan-sementara/${id}/klaim`,
      { method: 'PUT', headers: { Cookie: cashierCookie, 'Content-Type': 'application/json' }, body: '{}' },
    );
    const deleteDraft = async (id) => fetch(
      `${baseUrl}/api/pesanan-sementara/${id}`,
      { method: 'DELETE', headers: { Cookie: spgCookie } },
    );

    const waitingDraft = await createProductDraft();
    assert.equal((await sendDraftToCashier(waitingDraft.id_pesanan_sementara)).status, 200);
    assert.equal((await deleteDraft(waitingDraft.id_pesanan_sementara)).status, 200);

    const claimedDraft = await createProductDraft();
    assert.equal((await sendDraftToCashier(claimedDraft.id_pesanan_sementara)).status, 200);
    assert.equal((await claimDraft(claimedDraft.id_pesanan_sementara)).status, 200);
    assert.equal((await deleteDraft(claimedDraft.id_pesanan_sementara)).status, 200);

    assert.equal((await sendDraftToCashier(draftWithCustomerResult.data.id_pesanan_sementara)).status, 200);
    assert.equal((await claimDraft(draftWithCustomerResult.data.id_pesanan_sementara)).status, 200);
    const checkout = await fetch(
      `${baseUrl}/api/pesanan-sementara/${draftWithCustomerResult.data.id_pesanan_sementara}/checkout`,
      {
        method: 'POST',
        headers: { Cookie: cashierCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ metode_bayar: 'Tunai', jumlah_bayar: 50000, total_disetujui: 50000 }),
      },
    );
    assert.equal(checkout.status, 201);
    const convertedDraftDelete = await deleteDraft(draftWithCustomerResult.data.id_pesanan_sementara);
    assert.equal(convertedDraftDelete.status, 409);
    assert.equal((await convertedDraftDelete.json()).error.code, 'INVALID_STATUS');

    const reset = await fetch(`${baseUrl}/api/auth/password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: fs.readFileSync(resetTokenPath, 'utf8'),
        password: 'PasswordReset123!',
      }),
    });
    assert.equal(reset.status, 200);

    const replay = await fetch(`${baseUrl}/api/auth/password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: fs.readFileSync(resetTokenPath, 'utf8'),
        password: 'PasswordResetAgain123!',
      }),
    });
    assert.equal(replay.status, 400);

    const oldSession = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(oldSession.status, 401);

    const resetLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin-beyou', password: 'PasswordReset123!' }),
    });
    assert.equal(resetLogin.status, 200);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolve) => child.once('exit', resolve));
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
