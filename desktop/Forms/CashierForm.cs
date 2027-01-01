using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm : Form
{
    private readonly ApiClient _api;
    private readonly UserDto _user;
    private readonly ToolTip _toolTip = new();
    private readonly Dictionary<string, Image> _productThumbnailCache = new();
    private readonly DataGridView _queue = new() { Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false, AllowUserToDeleteRows = false, AutoGenerateColumns = false, SelectionMode = DataGridViewSelectionMode.FullRowSelect, MultiSelect = false, RowHeadersVisible = false, BackgroundColor = UiTheme.Surface, BorderStyle = BorderStyle.None };
    private readonly DataGridView _lines = new() { Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false, AllowUserToDeleteRows = false, AutoGenerateColumns = false, RowHeadersVisible = false, BackgroundColor = UiTheme.Surface, BorderStyle = BorderStyle.None, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill };
    private readonly Label _draftHeading = new() { Text = "Pilih draft dari antrean", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 15.5f, FontStyle.Bold), ForeColor = UiTheme.TextDark, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label _draftInfo = new() { Dock = DockStyle.Fill, ForeColor = UiTheme.Label, BackColor = UiTheme.Surface, Font = new Font("Segoe UI", 9.25f), TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label _validation = new() { Dock = DockStyle.Fill, ForeColor = UiTheme.Brand, BackColor = UiTheme.Surface, Font = new Font("Segoe UI", 9.25f, FontStyle.Bold), TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label _emptyDraftNotice = new()
    {
        Text = "Belum ada draft yang dipilih\r\nKlik salah satu pesanan pada antrean di sebelah kiri untuk meninjau dan memproses pembayaran.",
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleCenter,
        ForeColor = UiTheme.TextMuted,
        BackColor = UiTheme.Surface,
        Font = new Font("Segoe UI", 10f),
    };
    private readonly ComboBox _paymentMethod = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly Label _amountLabel = new() { Text = "JUMLAH DIBAYAR", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft };
    private readonly TextBox _amount = new() { Dock = DockStyle.Fill, TextAlign = HorizontalAlignment.Right, Font = new Font("Segoe UI", 10f), BorderStyle = BorderStyle.FixedSingle };
    private readonly Label _queueTotal = new() { Text = "Rp 0", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 17f, FontStyle.Bold), ForeColor = UiTheme.Brand, TextAlign = ContentAlignment.MiddleLeft };
    private readonly CheckBox _consent = new() { Text = "Pelanggan menyetujui harga dan total terbaru", AutoSize = true, Visible = false, ForeColor = UiTheme.Label, Font = new Font("Segoe UI", 9f) };
    private readonly Button _checkout = new() { Text = "Selesaikan pembayaran", Dock = DockStyle.Fill, Enabled = false };
    private readonly Button _cancelDraft = new() { Text = "Kembalikan ke antrean", AutoSize = true, MinimumSize = new Size(165, 36), Padding = new Padding(14, 0, 14, 0), Visible = false };
    private readonly Button _rejectDraft = new() { Text = "Tolak draft", AutoSize = true, MinimumSize = new Size(115, 36), Padding = new Padding(14, 0, 14, 0), Visible = false };
    private readonly Label _message = new() { Dock = DockStyle.Bottom, Height = 40, TextAlign = ContentAlignment.MiddleLeft, ForeColor = UiTheme.Brand, Font = new Font("Segoe UI", 9f), Padding = new Padding(16, 2, 16, 2), BackColor = UiTheme.PageBack };
    private readonly System.Windows.Forms.Timer _timer = new() { Interval = 12000 };
    private DraftDto? _selected;
    private DraftDetailDto? _detail;
    private ValidationDto? _validated;
    private SaleDto? _lastSale;
    private string _receiptCustomer = "";
    private bool _openingDraft;

    public CashierForm(ApiClient api, UserDto user)
    {
        _api = api;
        _user = user;
        Text = "BeYou | Kasir";
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        MinimumSize = new Size(980, 680);
        BackColor = UiTheme.PageBack;
        Font = new Font("Segoe UI", 9.5f);
        BuildQueueGrid();
        BuildLinesGrid();
        BuildLayout();
        Shown += async (_, _) =>
        {
            await RefreshQueueAsync();
            await LoadDirectOrderDataAsync();
        };
        _timer.Tick += async (_, _) => await RefreshQueueAsync();
        _timer.Start();
        _queue.CellClick += async (_, e) =>
        {
            if (e.RowIndex >= 0 && _queue.Rows[e.RowIndex].Tag is DraftDto draft)
                await OpenDraftAsync(draft);
        };
        _rejectDraft.Click += async (_, _) => await RejectCurrentDraftAsync();
        _paymentMethod.SelectedIndexChanged += (_, _) => UpdatePaymentHint();
        _checkout.Click += async (_, _) => await CheckoutAsync();
        _cancelDraft.Click += async (_, _) => await CancelCurrentDraftAsync();
        FormClosing += async (_, _) => { _timer.Stop(); _lines.DataSource = null; ClearProductThumbnailCache(); await _api.LogoutAsync(); _api.Dispose(); };
    }

    private void BuildQueueGrid()
    {
        UiTheme.StyleGrid(_queue);
        _queue.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _queue.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
        _queue.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PELANGGAN", DataPropertyName = "CustomerName", FillWeight = 125 });
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SPG", DataPropertyName = "SpgName", FillWeight = 85 });
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "TOTAL TERKINI", DataPropertyName = "CurrentTotal", FillWeight = 105 });
        _queue.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "STATUS", DataPropertyName = "Status", FillWeight = 110 });
    }

    private void BuildLinesGrid()
    {
        UiTheme.StyleGrid(_lines);
        _lines.RowTemplate.Height = 68;
        _lines.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        _lines.Columns.Add(new DataGridViewImageColumn { HeaderText = "", DataPropertyName = "ProductImage", FillWeight = 46, ImageLayout = DataGridViewImageCellLayout.Zoom });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PRODUK", DataPropertyName = "ProductName", FillWeight = 165 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SKU", DataPropertyName = "Sku", FillWeight = 90 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "QTY", DataPropertyName = "Quantity", FillWeight = 48 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA DRAFT", DataPropertyName = "DraftPriceText", FillWeight = 105 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA SEKARANG", DataPropertyName = "CurrentPriceText", FillWeight = 118 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "STOK", DataPropertyName = "StockStatus", FillWeight = 72 });
    }

    private Image GetProductThumbnail(DraftLineDto line)
        => GetProductThumbnail(line.ProductId, line.Category, line.ProductImageData, 56, 64);

    private Image GetProductThumbnail(string productId, string category, string? imageData, int width, int height)
    {
        var cacheKey = $"{productId}:{width}x{height}";
        if (_productThumbnailCache.TryGetValue(cacheKey, out var cached)) return cached;

        Image thumbnail;
        if (imageData is not null && imageData.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase))
        {
            var separator = imageData.IndexOf(',');
            if (separator >= 0)
            {
                try
                {
                    var bytes = Convert.FromBase64String(imageData[(separator + 1)..]);
                    using var stream = new MemoryStream(bytes);
                    using var source = Image.FromStream(stream);
                    thumbnail = CreateThumbnail(source, width, height);
                    _productThumbnailCache.Add(cacheKey, thumbnail);
                    return thumbnail;
                }
                catch (FormatException) { }
                catch (ArgumentException) { }
                catch (ExternalException) { }
            }
        }

        thumbnail = CreateCategoryThumbnail(category, width, height);
        _productThumbnailCache.Add(cacheKey, thumbnail);
        return thumbnail;
    }

    private static Image CreateThumbnail(Image source, int width, int height)
    {
        var thumbnail = new Bitmap(width, height);
        using var graphics = Graphics.FromImage(thumbnail);
        graphics.Clear(Color.FromArgb(237, 240, 233));
        graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
        var scale = Math.Min((width - 4f) / source.Width, (height - 4f) / source.Height);
        var scaledWidth = Math.Max(1, (int)(source.Width * scale));
        var scaledHeight = Math.Max(1, (int)(source.Height * scale));
        graphics.DrawImage(source, (width - scaledWidth) / 2, (height - scaledHeight) / 2, scaledWidth, scaledHeight);
        return thumbnail;
    }

    private static Image CreateCategoryThumbnail(string category, int width, int height)
    {
        var thumbnail = new Bitmap(width, height);
        using var graphics = Graphics.FromImage(thumbnail);
        graphics.Clear(Color.FromArgb(237, 240, 233));
        TextRenderer.DrawText(
            graphics,
            string.IsNullOrWhiteSpace(category) ? "?" : category[..1].ToUpperInvariant(),
            SystemFonts.MessageBoxFont,
            new Rectangle(0, 0, thumbnail.Width, thumbnail.Height),
            Color.FromArgb(115, 128, 118),
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
        return thumbnail;
    }

    private void ClearProductThumbnailCache()
    {
        foreach (var image in _productThumbnailCache.Values) image.Dispose();
        _productThumbnailCache.Clear();
    }

    private void BuildLayout()
    {
        var header = new Panel { Dock = DockStyle.Top, Height = 74, BackColor = UiTheme.Surface, Padding = new Padding(22, 12, 22, 12) };
        var headerLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 4, RowCount = 1, BackColor = UiTheme.Surface };
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        headerLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        headerLayout.Controls.Add(new Label
        {
            Text = "BEYOU  /  KASIR",
            Dock = DockStyle.Fill,
            Font = new Font("Segoe UI", 18f, FontStyle.Bold),
            ForeColor = UiTheme.Brand,
            TextAlign = ContentAlignment.MiddleLeft,
        }, 0, 0);

        var accountSettings = new Button
        {
            Text = "Pengaturan akun",
            AutoSize = true,
            MinimumSize = new Size(155, 38),
            Padding = new Padding(14, 0, 14, 0),
            Margin = new Padding(0, 6, 10, 6),
            Anchor = AnchorStyles.None,
        };
        UiTheme.StyleSecondaryButton(accountSettings);
        accountSettings.Click += (_, _) => { using var settings = new AccountSettingsForm(_api, _user); settings.ShowDialog(this); };
        headerLayout.Controls.Add(accountSettings, 1, 0);

        var historyButton = new Button
        {
            Text = "Riwayat penjualan",
            AutoSize = true,
            MinimumSize = new Size(170, 38),
            Padding = new Padding(14, 0, 14, 0),
            Margin = new Padding(0, 6, 18, 6),
            Anchor = AnchorStyles.None,
        };
        UiTheme.StylePrimaryButton(historyButton);
        historyButton.Click += (_, _) => { using var history = new SalesHistoryForm(_api); history.ShowDialog(this); };
        headerLayout.Controls.Add(historyButton, 2, 0);

        headerLayout.Controls.Add(new Label
        {
            Text = $"{_user.Name}  ·  Kasir",
            AutoSize = true,
            Dock = DockStyle.Fill,
            ForeColor = UiTheme.Label,
            Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
            TextAlign = ContentAlignment.MiddleRight,
            Padding = new Padding(6, 0, 0, 0),
        }, 3, 0);
        header.Controls.Add(headerLayout);

        var tabs = new TabControl { Dock = DockStyle.Fill, Padding = new Point(16, 6), Font = new Font("Segoe UI", 9.5f, FontStyle.Bold) };
        var queuePage = new TabPage("Antrean draft") { BackColor = UiTheme.PageBack, Padding = new Padding(12) };
        var queueLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, BackColor = UiTheme.PageBack };
        queueLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 36));
        queueLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 64));
        queueLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        // Left: Antrean pesanan
        var left = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            Padding = new Padding(18),
            BackColor = UiTheme.Surface,
            Margin = new Padding(0, 0, 8, 0),
        };
        left.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        left.RowStyles.Add(new RowStyle(SizeType.Absolute, 64));
        left.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var leftHeader = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 2, BackColor = UiTheme.Surface, Margin = Padding.Empty };
        leftHeader.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        leftHeader.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 42));
        leftHeader.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));
        leftHeader.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var leftTitle = new Label { Text = "Antrean pesanan", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 15.5f, FontStyle.Bold), ForeColor = UiTheme.TextDark, TextAlign = ContentAlignment.MiddleLeft };
        var leftHint = new Label { Text = "Klik draft untuk meninjau • diperbarui otomatis", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, Font = new Font("Segoe UI", 9f), TextAlign = ContentAlignment.TopLeft };
        var refreshQueueBtn = UiTheme.CreateRefreshButton(_toolTip, 36);
        refreshQueueBtn.Anchor = AnchorStyles.Right | AnchorStyles.Top;
        refreshQueueBtn.Click += async (_, _) => await RefreshQueueAsync();

        leftHeader.Controls.Add(leftTitle, 0, 0);
        leftHeader.Controls.Add(refreshQueueBtn, 1, 0);
        leftHeader.SetRowSpan(refreshQueueBtn, 2);
        leftHeader.Controls.Add(leftHint, 0, 1);

        left.Controls.Add(leftHeader, 0, 0);
        left.Controls.Add(_queue, 0, 1);

        // Right: Detail draft + payment (matching Kasir panel style!)
        var right = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 7,
            Padding = new Padding(20),
            BackColor = UiTheme.Surface,
            Margin = new Padding(8, 0, 0, 0),
        };
        right.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 42));   // 0: Heading + action buttons
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 42));   // 1: Draft info label (no scrollbar!)
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));   // 2: Validation banner label (no scrollbar!)
        right.RowStyles.Add(new RowStyle(SizeType.Percent, 100));   // 3: Lines grid / empty notice
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 78));   // 4: Total summary box (like Kasir!)
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 28));   // 5: Consent checkbox row
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 114));  // 6: Payment method + amount + Selesaikan pembayaran

        var topActionRow = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, BackColor = UiTheme.Surface, Margin = Padding.Empty };
        topActionRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        topActionRow.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        topActionRow.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var draftButtons = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.LeftToRight, WrapContents = false, AutoSize = true, Margin = Padding.Empty, Padding = new Padding(0, 2, 0, 0) };
        UiTheme.StyleSecondaryButton(_cancelDraft);
        UiTheme.StyleDangerButton(_rejectDraft);
        _cancelDraft.Margin = new Padding(0, 0, 8, 0);
        _rejectDraft.Margin = Padding.Empty;
        draftButtons.Controls.Add(_cancelDraft);
        draftButtons.Controls.Add(_rejectDraft);

        topActionRow.Controls.Add(_draftHeading, 0, 0);
        topActionRow.Controls.Add(draftButtons, 1, 0);

        var linesHost = new Panel { Dock = DockStyle.Fill, BackColor = UiTheme.Surface, Margin = new Padding(0, 6, 0, 8) };
        linesHost.Controls.Add(_lines);
        linesHost.Controls.Add(_emptyDraftNotice);
        _emptyDraftNotice.BringToFront();

        var queueTotalBox = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            Padding = new Padding(14, 8, 14, 8),
            Margin = new Padding(0, 2, 0, 4),
            BackColor = UiTheme.BrandSoft,
        };
        queueTotalBox.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        queueTotalBox.RowStyles.Add(new RowStyle(SizeType.Absolute, 20));
        queueTotalBox.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        queueTotalBox.Controls.Add(new Label { Text = "TOTAL PESANAN", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = UiTheme.TextMuted, TextAlign = ContentAlignment.MiddleLeft }, 0, 0);
        queueTotalBox.Controls.Add(_queueTotal, 0, 1);

        var consentWrap = new Panel { Dock = DockStyle.Fill, BackColor = UiTheme.Surface, Padding = new Padding(0, 4, 0, 0) };
        consentWrap.Controls.Add(_consent);

        var paymentBar = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 2,
            RowCount = 3,
            Padding = new Padding(0, 2, 0, 0),
            Margin = Padding.Empty,
            BackColor = UiTheme.Surface,
        };
        paymentBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 45));
        paymentBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 55));
        paymentBar.RowStyles.Add(new RowStyle(SizeType.Absolute, 20));
        paymentBar.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));
        paymentBar.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        _paymentMethod.Items.AddRange(["Tunai", "QRIS", "Debit"]);
        _paymentMethod.SelectedIndex = 0;
        _paymentMethod.Margin = new Padding(0, 2, 10, 4);
        _amount.Margin = new Padding(0, 2, 0, 4);
        UiTheme.StylePrimaryButton(_checkout, 10f);
        _checkout.Margin = new Padding(0, 6, 0, 0);

        paymentBar.Controls.Add(new Label { Text = "METODE BAYAR", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft }, 0, 0);
        paymentBar.Controls.Add(_amountLabel, 1, 0);
        paymentBar.Controls.Add(_paymentMethod, 0, 1);
        paymentBar.Controls.Add(_amount, 1, 1);
        paymentBar.Controls.Add(_checkout, 0, 2);
        paymentBar.SetColumnSpan(_checkout, 2);

        right.Controls.Add(topActionRow, 0, 0);
        right.Controls.Add(_draftInfo, 0, 1);
        right.Controls.Add(_validation, 0, 2);
        right.Controls.Add(linesHost, 0, 3);
        right.Controls.Add(queueTotalBox, 0, 4);
        right.Controls.Add(consentWrap, 0, 5);
        right.Controls.Add(paymentBar, 0, 6);

        queueLayout.Controls.Add(left, 0, 0);
        queueLayout.Controls.Add(right, 1, 0);
        queuePage.Controls.Add(queueLayout);

        tabs.TabPages.Add(BuildDirectOrderTab());
        tabs.TabPages.Add(queuePage);
        tabs.SelectedIndexChanged += async (_, _) =>
        {
            if (tabs.SelectedIndex == 0)
            {
                await LoadDirectOrderDataAsync();
                RenderCatalog();
            }
            else await RefreshQueueAsync();
        };
        Controls.Add(tabs);
        Controls.Add(header);
        Controls.Add(_message);

        _queue.CellFormatting += (_, e) => { if (_queue.Columns[e.ColumnIndex].DataPropertyName == "CurrentTotal" && e.Value is long total) e.Value = Money(total); };
        _lines.CellFormatting += (_, e) =>
        {
            if (_lines.Columns[e.ColumnIndex].DataPropertyName == "DraftPriceText" && e.RowIndex >= 0 && _detail is not null)
                e.Value = Money(_detail.Lines[e.RowIndex].DraftPrice);
            else if (_lines.Columns[e.ColumnIndex].DataPropertyName == "CurrentPriceText" && e.RowIndex >= 0 && _detail is not null)
                e.Value = Money(_detail.Lines[e.RowIndex].CurrentPrice);
            else if (_lines.Columns[e.ColumnIndex].DataPropertyName == "StockStatus" && e.RowIndex >= 0 && _detail is not null)
            {
                var line = _detail.Lines[e.RowIndex];
                e.Value = !line.IsActive ? "Nonaktif" : line.Stock >= line.Quantity ? $"{line.Stock}" : $"Kurang {line.Quantity - line.Stock}";
                e.CellStyle.ForeColor = line.IsActive && line.Stock >= line.Quantity ? UiTheme.Brand : UiTheme.Danger;
            }
        };
    }

    private static void StyleGrid(DataGridView grid) => UiTheme.StyleGrid(grid);
}
