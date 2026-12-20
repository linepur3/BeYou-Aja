using System.Drawing;
using System.Drawing.Printing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm : Form
{
    private readonly ApiClient _api;
    private readonly UserDto _user;
    private readonly DataGridView _queue = new() { Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false, AllowUserToDeleteRows = false, AutoGenerateColumns = false, SelectionMode = DataGridViewSelectionMode.FullRowSelect, MultiSelect = false, RowHeadersVisible = false, BackgroundColor = Color.White, BorderStyle = BorderStyle.None };
    private readonly DataGridView _lines = new() { Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false, AllowUserToDeleteRows = false, AutoGenerateColumns = false, RowHeadersVisible = false, BackgroundColor = Color.White, BorderStyle = BorderStyle.None, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill };
    private readonly Label _draftHeading = new() { Text = "Pilih draft dari antrean", Dock = DockStyle.Top, Height = 32, Font = new Font("Segoe UI", 14, FontStyle.Bold) };
    private readonly TextBox _draftInfo = new() { Dock = DockStyle.Top, Height = 62, ForeColor = Color.FromArgb(71, 85, 75), BackColor = Color.White, ReadOnly = true, Multiline = true, ScrollBars = ScrollBars.Vertical, BorderStyle = BorderStyle.None };
    private readonly TextBox _validation = new() { Dock = DockStyle.Top, Height = 82, ForeColor = Color.FromArgb(55, 93, 69), BackColor = Color.White, ReadOnly = true, Multiline = true, ScrollBars = ScrollBars.Vertical, BorderStyle = BorderStyle.None };
    private readonly ComboBox _paymentMethod = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 160 };
    private readonly TextBox _amount = new() { Width = 180, TextAlign = HorizontalAlignment.Right };
    private readonly CheckBox _consent = new() { Text = "Pelanggan menyetujui harga dan total terbaru", AutoSize = true };
    private readonly Button _checkout = new() { Text = "Selesaikan pembayaran", Width = 210, Height = 38, Enabled = false };
    private readonly Button _claim = new() { Text = "Klaim & validasi draft", Width = 190, Height = 34 };
    private readonly Button _cancelDraft = new() { Text = "Batalkan draft", Width = 145, Height = 34, Visible = false };
    private readonly Label _message = new() { Dock = DockStyle.Bottom, Height = 48, TextAlign = ContentAlignment.MiddleLeft, ForeColor = Color.Firebrick, AutoEllipsis = false, Padding = new Padding(12, 2, 12, 2) };
    private readonly System.Windows.Forms.Timer _timer = new() { Interval = 12000 };
    private DraftDto? _selected;
    private DraftDetailDto? _detail;
    private ValidationDto? _validated;
    private SaleDto? _lastSale;
    private string _receiptCustomer = "";

    public CashierForm(ApiClient api, UserDto user)
    {
        _api = api; _user = user;
        Text = "BeYou | Antrean Kasir"; StartPosition = FormStartPosition.CenterScreen; WindowState = FormWindowState.Maximized; MinimumSize = new Size(1120, 700); BackColor = Color.FromArgb(246, 247, 242);
        BuildQueueGrid(); BuildLinesGrid(); BuildLayout();
        Shown += async (_, _) => await RefreshQueueAsync();
        _timer.Tick += async (_, _) => await RefreshQueueAsync(); _timer.Start();
        _queue.CellDoubleClick += async (_, e) => { if (e.RowIndex >= 0 && _queue.Rows[e.RowIndex].Tag is DraftDto draft) await OpenDraftAsync(draft); };
        _claim.Click += async (_, _) => { if (_selected is not null) await OpenDraftAsync(_selected); };
        _paymentMethod.SelectedIndexChanged += (_, _) => UpdatePaymentHint();
        _checkout.Click += async (_, _) => await CheckoutAsync();
        _cancelDraft.Click += async (_, _) => await CancelCurrentDraftAsync();
        FormClosing += async (_, _) => { _timer.Stop(); await _api.LogoutAsync(); _api.Dispose(); };
    }

    private void BuildQueueGrid()
    {
        _queue.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _queue.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
        _queue.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PELANGGAN", DataPropertyName = "CustomerName", FillWeight = 125 });
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SPG", DataPropertyName = "SpgName", FillWeight = 90 });
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "TOTAL TERKINI", DataPropertyName = "CurrentTotal", FillWeight = 100 });
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "STATUS", DataPropertyName = "Status", FillWeight = 105 });
    }

    private void BuildLinesGrid()
    {
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PRODUK", DataPropertyName = "ProductName", FillWeight = 170 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SKU", DataPropertyName = "Sku", FillWeight = 90 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "QTY", DataPropertyName = "Quantity", FillWeight = 45 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA DRAFT", DataPropertyName = "DraftPriceText", FillWeight = 95 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA SEKARANG", DataPropertyName = "CurrentPriceText", FillWeight = 105 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "STOK", DataPropertyName = "StockStatus", FillWeight = 65 });
    }

    private void BuildLayout()
    {
        var header = new Panel { Dock = DockStyle.Top, Height = 76, BackColor = Color.White, Padding = new Padding(22, 13, 22, 10) };
        header.Controls.Add(new Label { Text = "BEYOU  /  KASIR", AutoSize = true, Font = new Font("Segoe UI", 18, FontStyle.Bold), ForeColor = Color.FromArgb(35, 80, 67), Location = new Point(22, 10) });
        header.Controls.Add(new Label { Text = $"{_user.Name}  ·  Kasir", Width = 320, Height = 42, ForeColor = Color.FromArgb(71, 85, 75), TextAlign = ContentAlignment.MiddleRight, AutoEllipsis = true, Anchor = AnchorStyles.Top | AnchorStyles.Right, Location = new Point(Width - 370, 15) });
        var accountSettings = new Button { Text = "Pengaturan akun", Width = 145, Height = 34, Anchor = AnchorStyles.Top | AnchorStyles.Right, Location = new Point(Width - 535, 19), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(236, 243, 237) };
        accountSettings.Click += (_, _) => { using var settings = new AccountSettingsForm(_api, _user); settings.ShowDialog(this); };
        header.Controls.Add(accountSettings);

        var split = new SplitContainer { Dock = DockStyle.Fill, SplitterDistance = 430, Panel1MinSize = 300, Panel2MinSize = 480, BackColor = Color.FromArgb(246, 247, 242), Padding = new Padding(12) };
        var left = new Panel { Dock = DockStyle.Fill, Padding = new Padding(12), BackColor = Color.White };
        var leftTitle = new Label { Text = "Antrean pesanan", Dock = DockStyle.Top, Height = 38, Font = new Font("Segoe UI", 15, FontStyle.Bold) };
        var leftHint = new Label { Text = "Draft dari SPG • diperbarui otomatis", Dock = DockStyle.Top, Height = 26, ForeColor = Color.DimGray };
        var refresh = new Button { Text = "Muat ulang", Dock = DockStyle.Top, Height = 34, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(236, 243, 237) };
        refresh.Click += async (_, _) => await RefreshQueueAsync();
        left.Controls.Add(_queue); left.Controls.Add(refresh); left.Controls.Add(leftHint); left.Controls.Add(leftTitle); split.Panel1.Controls.Add(left);

        var right = new Panel { Dock = DockStyle.Fill, Padding = new Padding(18), BackColor = Color.White };
        var paymentBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 152, FlowDirection = FlowDirection.LeftToRight, WrapContents = true, Padding = new Padding(0, 10, 0, 0) };
        var methodBlock = new Panel { Width = 185, Height = 68 };
        methodBlock.Controls.Add(new Label { Text = "METODE PEMBAYARAN", AutoSize = true, ForeColor = Color.DimGray, Location = new Point(0, 0) }); _paymentMethod.Items.AddRange(["Tunai", "QRIS", "Debit"]); _paymentMethod.SelectedIndex = 0; _paymentMethod.Location = new Point(0, 24); methodBlock.Controls.Add(_paymentMethod);
        var amountBlock = new Panel { Width = 215, Height = 68 };
        amountBlock.Controls.Add(new Label { Text = "JUMLAH DIBAYAR", AutoSize = true, ForeColor = Color.DimGray, Location = new Point(0, 0) }); _amount.Location = new Point(0, 24); amountBlock.Controls.Add(_amount);
        paymentBar.Controls.Add(methodBlock); paymentBar.Controls.Add(amountBlock); paymentBar.Controls.Add(_consent); paymentBar.Controls.Add(_checkout);
        var review = new Label { Text = "DETAIL PRODUK & VALIDASI", Dock = DockStyle.Top, Height = 30, ForeColor = Color.DimGray, Font = new Font("Segoe UI", 9, FontStyle.Bold) };
        var actionRow = new Panel { Dock = DockStyle.Top, Height = 45 };
        _claim.Location = new Point(0, 3); actionRow.Controls.Add(_claim);
        _cancelDraft.Location = new Point(205, 3); actionRow.Controls.Add(_cancelDraft);
        right.Controls.Add(_lines); right.Controls.Add(paymentBar); right.Controls.Add(_validation); right.Controls.Add(_draftInfo); right.Controls.Add(actionRow); right.Controls.Add(review); right.Controls.Add(_draftHeading); split.Panel2.Controls.Add(right);
        Controls.Add(split); Controls.Add(header); Controls.Add(_message);
        _queue.CellFormatting += (_, e) => { if (_queue.Columns[e.ColumnIndex].DataPropertyName == "CurrentTotal" && e.Value is long total) e.Value = Money(total); };
        _lines.CellFormatting += (_, e) => { if (_lines.Columns[e.ColumnIndex].DataPropertyName == "DraftPriceText" && e.RowIndex >= 0 && _detail is not null) e.Value = Money(_detail.Lines[e.RowIndex].DraftPrice); else if (_lines.Columns[e.ColumnIndex].DataPropertyName == "CurrentPriceText" && e.RowIndex >= 0 && _detail is not null) e.Value = Money(_detail.Lines[e.RowIndex].CurrentPrice); else if (_lines.Columns[e.ColumnIndex].DataPropertyName == "StockStatus" && e.RowIndex >= 0 && _detail is not null) { var line = _detail.Lines[e.RowIndex]; e.Value = !line.IsActive ? "Nonaktif" : line.Stock >= line.Quantity ? $"{line.Stock}" : $"Kurang {line.Quantity - line.Stock}"; e.CellStyle.ForeColor = line.IsActive && line.Stock >= line.Quantity ? Color.DarkGreen : Color.Firebrick; } };
    }
}
