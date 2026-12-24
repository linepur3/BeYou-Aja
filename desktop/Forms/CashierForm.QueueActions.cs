using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm : Form
{
    private async Task RefreshQueueAsync()
        {
            if (IsDisposed || _api.Token is null) return;
            try
            {
                var drafts = await _api.GetAsync<List<DraftDto>>("pesanan-sementara");
                _queue.Rows.Clear();
                foreach (var draft in drafts)
                {
                    var index = _queue.Rows.Add(draft.CustomerName ?? "Tanpa pelanggan", draft.SpgName, draft.CurrentTotal, draft.Status.Replace('_', ' '));
                    _queue.Rows[index].Tag = draft;
                }
                _message.Text = drafts.Count == 0 ? "Belum ada pesanan menunggu kasir." : $"{drafts.Count} draft aktif di antrean.";
                _message.ForeColor = Color.FromArgb(75, 97, 79);
            }
            catch (Exception ex)
            {
                if (HandleExpiredSession()) return;
                _message.Text = ex.Message; _message.ForeColor = Color.Firebrick;
            }
        }

        private async Task OpenDraftAsync(DraftDto draft)
        {
            _selected = draft; _validated = null; _detail = null; _lines.DataSource = null; ClearProductThumbnailCache(); _cancelDraft.Visible = false; _rejectDraft.Visible = false; _checkout.Enabled = false; _claim.Enabled = false; _message.Text = "Memeriksa draft…";
            try
            {
                if (draft.Status == "MENUNGGU_KASIR")
                    await _api.PutAsync<DraftDetailDto>($"pesanan-sementara/{Uri.EscapeDataString(draft.Id)}/klaim", new { });
                _detail = await _api.GetAsync<DraftDetailDto>($"pesanan-sementara/{Uri.EscapeDataString(draft.Id)}");
                if (_detail.Status != "DIPROSES_KASIR" || _detail.CashierId != _user.Id) throw new InvalidOperationException("Draft ini sedang diproses oleh kasir lain atau statusnya telah berubah.");
                _validated = await _api.GetAsync<ValidationDto>($"pesanan-sementara/{Uri.EscapeDataString(draft.Id)}/validasi");
                ShowDraftReview();
                await RefreshQueueAsync();
            }
            catch (Exception ex) { if (!HandleExpiredSession()) { _message.Text = ex.Message; _message.ForeColor = Color.Firebrick; } }
            finally { _claim.Enabled = _selected is not null; }
        }

        private void ShowDraftReview()
        {
            if (_detail is null || _validated is null) return;
            _draftHeading.Text = $"Review draft  #{_detail.Id[..Math.Min(8, _detail.Id.Length)].ToUpperInvariant()}";
            _draftInfo.Text = $"Pelanggan: {_detail.CustomerName ?? "Tanpa pelanggan"}     •     SPG: {_detail.SpgName}     •     Status: {_detail.Status.Replace('_', ' ')}{(string.IsNullOrWhiteSpace(_detail.Note) ? "" : $"\r\nCatatan: {_detail.Note}")}";
            _lines.DataSource = _detail.Lines.Select(line => new LineRow(line, GetProductThumbnail(line))).ToList();
            _validation.Text = _validated.Issues.Count > 0
                ? "STOK TIDAK CUKUP — " + string.Join("; ", _validated.Issues.Select(issue => $"{issue.ProductName}: stok {issue.Stock}, perlu {issue.Requested}"))
                : _validated.PriceChanged
                    ? $"HARGA BERUBAH — Total draft {Money(_validated.DraftTotal)}, total sekarang {Money(_validated.CurrentTotal)}. Minta persetujuan pelanggan sebelum checkout."
                    : $"Validasi berhasil. Total saat ini: {Money(_validated.CurrentTotal)}.";
            _validation.ForeColor = _validated.Issues.Count > 0 ? Color.Firebrick : _validated.PriceChanged ? Color.DarkGoldenrod : Color.DarkGreen;
            _consent.Visible = _validated.PriceChanged; _consent.Checked = false;
            _amount.Text = _paymentMethod.SelectedItem?.ToString() == "Tunai" ? _validated.CurrentTotal.ToString() : _validated.CurrentTotal.ToString();
            _claim.Text = "Validasi ulang";
            _cancelDraft.Visible = true;
            _rejectDraft.Visible = true;
            _checkout.Enabled = _validated.Issues.Count == 0;
            _message.Text = "Periksa jumlah, harga terbaru, dan persetujuan pelanggan sebelum menyelesaikan pembayaran."; _message.ForeColor = Color.FromArgb(75, 97, 79);
            UpdatePaymentHint();
        }

        private void UpdatePaymentHint()
        {
            if (_paymentMethod.SelectedItem?.ToString() == "Tunai") _amountBlockText("Jumlah tunai diterima");
            else { _amountBlockText("Jumlah dibayar (harus pas)"); if (_validated is not null) _amount.Text = _validated.CurrentTotal.ToString(); }
        }

        private void _amountBlockText(string text)
        {
            if (_amount.Parent is null) return;
            foreach (Control control in _amount.Parent.Controls) if (control is Label label) label.Text = text.ToUpperInvariant();
        }

        private async Task CheckoutAsync()
        {
            if (_detail is null || _validated is null || _selected is null) return;
            var selectedId = _selected.Id;
            if (_validated.PriceChanged && !_consent.Checked) { _message.Text = "Minta dan tandai persetujuan pelanggan terhadap total terbaru."; _message.ForeColor = Color.Firebrick; return; }
            if (!long.TryParse(_amount.Text.Trim(), out var amount) || amount < 0) { _message.Text = "Masukkan jumlah pembayaran dalam angka rupiah."; _message.ForeColor = Color.Firebrick; return; }
            var method = _paymentMethod.SelectedItem?.ToString() ?? "Tunai";
            if (method == "Tunai" && amount < _validated.CurrentTotal) { _message.Text = "Jumlah uang tunai belum mencukupi total."; _message.ForeColor = Color.Firebrick; return; }
            if (method != "Tunai" && amount != _validated.CurrentTotal) { _message.Text = "Pembayaran QRIS dan Debit harus sama persis dengan total."; _message.ForeColor = Color.Firebrick; return; }
            _checkout.Enabled = false; _message.Text = "Menyimpan transaksi dan mengurangi stok…";
            try
            {
                _lastSale = await _api.PostAsync<SaleDto>($"pesanan-sementara/{Uri.EscapeDataString(selectedId)}/checkout", new { metode_bayar = method, jumlah_bayar = amount, total_disetujui = _validated.CurrentTotal });
                _receiptCustomer = _detail.CustomerName ?? "Tanpa pelanggan";
                _receiptLines.Clear();
                _receiptLines.AddRange(_validated.Lines.Select(line => new ReceiptLine(
                    line.ProductName,
                    line.Sku,
                    $"{line.Color}/{line.Size}",
                    line.Quantity,
                    line.CurrentPrice)));
                ShowReceipt();
                _selected = null; _detail = null; _validated = null; _lines.DataSource = null; ClearProductThumbnailCache();
                _draftHeading.Text = "Pilih draft dari antrean"; _draftInfo.Text = ""; _validation.Text = ""; _checkout.Enabled = false; _claim.Text = "Klaim & validasi draft"; _cancelDraft.Visible = false; _rejectDraft.Visible = false;
                await RefreshQueueAsync();
            }
            catch (Exception ex)
            {
                if (HandleExpiredSession()) return;
                _message.Text = ex.Message; _message.ForeColor = Color.Firebrick;
                if (_selected?.Id == selectedId)
                {
                    try
                    {
                        _validated = await _api.GetAsync<ValidationDto>($"pesanan-sementara/{Uri.EscapeDataString(selectedId)}/validasi");
                        ShowDraftReview();
                    }
                    catch (Exception refreshError)
                    {
                        _message.Text = $"{ex.Message} Gagal memuat ulang validasi: {refreshError.Message}";
                        _message.ForeColor = Color.Firebrick;
                    }
                }
            }
            finally { _checkout.Enabled = _validated?.Issues.Count == 0; }
        }

        private async Task CancelCurrentDraftAsync()
        {
            if (_detail is null || _detail.Status != "DIPROSES_KASIR" || _detail.CashierId != _user.Id) return;
            if (MessageBox.Show("Kembalikan draft ke antrean kasir? Draft tidak akan dihapus.", "Kembalikan ke antrean", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            try
            {
                await _api.PutAsync<DraftDetailDto>($"pesanan-sementara/{Uri.EscapeDataString(_detail.Id)}/lepas", new { });
                _selected = null; _detail = null; _validated = null; _lines.DataSource = null; ClearProductThumbnailCache();
                _draftHeading.Text = "Pilih draft dari antrean"; _draftInfo.Text = ""; _validation.Text = ""; _checkout.Enabled = false; _claim.Text = "Klaim & validasi draft"; _cancelDraft.Visible = false; _rejectDraft.Visible = false;
                _message.Text = "Draft dikembalikan ke antrean tanpa dihapus."; _message.ForeColor = Color.FromArgb(75, 97, 79);
                await RefreshQueueAsync();
            }
            catch (Exception ex) { if (!HandleExpiredSession()) { _message.Text = ex.Message; _message.ForeColor = Color.Firebrick; } }
        }

        private async Task RejectCurrentDraftAsync()
        {
            if (_detail is null || _detail.Status != "DIPROSES_KASIR" || _detail.CashierId != _user.Id) return;
            if (MessageBox.Show("Tolak draft ini? Draft tetap tersimpan dengan status ditolak dan alasan pembatalan.", "Tolak draft", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            try
            {
                await _api.PutAsync<DraftDetailDto>(
                    $"pesanan-sementara/{Uri.EscapeDataString(_detail.Id)}/batal",
                    new { alasan_batal = "Ditolak oleh kasir" });
                _selected = null; _detail = null; _validated = null; _lines.DataSource = null; ClearProductThumbnailCache();
                _draftHeading.Text = "Pilih draft dari antrean"; _draftInfo.Text = ""; _validation.Text = ""; _checkout.Enabled = false; _claim.Text = "Klaim & validasi draft"; _cancelDraft.Visible = false; _rejectDraft.Visible = false;
                _message.Text = "Draft ditolak dan tetap tersimpan dalam riwayat."; _message.ForeColor = Color.FromArgb(75, 97, 79);
                await RefreshQueueAsync();
            }
            catch (Exception ex) { if (!HandleExpiredSession()) { _message.Text = ex.Message; _message.ForeColor = Color.Firebrick; } }
        }

        private bool HandleExpiredSession()
        {
            if (_api.Token is not null) return false;
            MessageBox.Show("Sesi berakhir. Silakan masuk kembali.", "Sesi berakhir", MessageBoxButtons.OK, MessageBoxIcon.Information);
            Close();
            return true;
        }
}
