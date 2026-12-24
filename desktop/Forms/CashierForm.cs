using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Printing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm : Form
{
    private readonly ApiClient _api;
    private readonly UserDto _user;
    private readonly Dictionary<string, Image> _productThumbnailCache = new();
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
    private readonly Button _cancelDraft = new() { Text = "Kembalikan ke antrean", Width = 155, Height = 34, Visible = false };
    private readonly Button _rejectDraft = new() { Text = "Tolak draft", Width = 110, Height = 34, Visible = false, BackColor = Color.FromArgb(251, 235, 232), ForeColor = Color.Firebrick };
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
        Text = "BeYou | Kasir"; StartPosition = FormStartPosition.CenterScreen; WindowState = FormWindowState.Maximized; MinimumSize = new Size(800, 600); BackColor = Color.FromArgb(246, 247, 242);
        BuildQueueGrid(); BuildLinesGrid(); BuildLayout();
        Shown += async (_, _) =>
        {
            await RefreshQueueAsync();
            await LoadDirectOrderDataAsync();
        };
        _timer.Tick += async (_, _) => await RefreshQueueAsync(); _timer.Start();
        _queue.CellDoubleClick += async (_, e) => { if (e.RowIndex >= 0 && _queue.Rows[e.RowIndex].Tag is DraftDto draft) await OpenDraftAsync(draft); };
        _claim.Click += async (_, _) => { if (_selected is not null) await OpenDraftAsync(_selected); };
        _rejectDraft.Click += async (_, _) => await RejectCurrentDraftAsync();
        _paymentMethod.SelectedIndexChanged += (_, _) => UpdatePaymentHint();
        _checkout.Click += async (_, _) => await CheckoutAsync();
        _cancelDraft.Click += async (_, _) => await CancelCurrentDraftAsync();
        FormClosing += async (_, _) => { _timer.Stop(); _lines.DataSource = null; ClearProductThumbnailCache(); await _api.LogoutAsync(); _api.Dispose(); };
    }

    private void BuildQueueGrid()
    {
        StyleGrid(_queue);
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
        StyleGrid(_lines);
        _lines.RowTemplate.Height = 68;
        _lines.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        _lines.Columns.Add(new DataGridViewImageColumn { HeaderText = "", DataPropertyName = "ProductImage", FillWeight = 42, ImageLayout = DataGridViewImageCellLayout.Zoom });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PRODUK", DataPropertyName = "ProductName", FillWeight = 170 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SKU", DataPropertyName = "Sku", FillWeight = 90 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "QTY", DataPropertyName = "Quantity", FillWeight = 45 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA DRAFT", DataPropertyName = "DraftPriceText", FillWeight = 95 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA SEKARANG", DataPropertyName = "CurrentPriceText", FillWeight = 105 });
        _lines.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "STOK", DataPropertyName = "StockStatus", FillWeight = 65 });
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
        var header = new Panel { Dock = DockStyle.Top, Height = 76, BackColor = Color.White, Padding = new Padding(22, 10, 22, 10) };
        var headerLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 3, RowCount = 1 };
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 150));
        headerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 320));
        headerLayout.Controls.Add(new Label
        {
            Text = "BEYOU  /  KASIR",
            Dock = DockStyle.Fill,
            Font = new Font("Segoe UI", 18, FontStyle.Bold),
            ForeColor = Color.FromArgb(35, 80, 67),
            TextAlign = ContentAlignment.MiddleLeft
        }, 0, 0);
        var accountSettings = new Button { Text = "Pengaturan akun", Dock = DockStyle.Fill, Margin = new Padding(0, 12, 12, 12), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(236, 243, 237) };
        accountSettings.Click += (_, _) => { using var settings = new AccountSettingsForm(_api, _user); settings.ShowDialog(this); };
        headerLayout.Controls.Add(accountSettings, 1, 0);
        headerLayout.Controls.Add(new Label
        {
            Text = $"{_user.Name}  ·  Kasir",
            Dock = DockStyle.Fill,
            ForeColor = Color.FromArgb(71, 85, 75),
            TextAlign = ContentAlignment.MiddleRight,
            AutoEllipsis = true
        }, 2, 0);
        header.Controls.Add(headerLayout);

        var tabs = new TabControl { Dock = DockStyle.Fill, Padding = new Point(14, 6) };
        var queuePage = new TabPage("Antrean draft") { BackColor = Color.FromArgb(246, 247, 242), Padding = new Padding(10) };
        var queueLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, BackColor = Color.FromArgb(246, 247, 242) };
        queueLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 35));
        queueLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 65));
        queueLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var left = new Panel { Dock = DockStyle.Fill, Padding = new Padding(12), BackColor = Color.White };
        var leftTitle = new Label { Text = "Antrean pesanan", Dock = DockStyle.Top, Height = 38, Font = new Font("Segoe UI", 15, FontStyle.Bold) };
        var leftHint = new Label { Text = "Draft dari SPG • diperbarui otomatis", Dock = DockStyle.Top, Height = 26, ForeColor = Color.DimGray };
        var refresh = new Button { Text = "Muat ulang", Dock = DockStyle.Top, Height = 34, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(236, 243, 237) };
        refresh.Click += async (_, _) => await RefreshQueueAsync();
        left.Controls.Add(_queue); left.Controls.Add(refresh); left.Controls.Add(leftHint); left.Controls.Add(leftTitle);

        var right = new Panel { Dock = DockStyle.Fill, Padding = new Padding(18), BackColor = Color.White };
        var paymentBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 152, FlowDirection = FlowDirection.LeftToRight, WrapContents = true, Padding = new Padding(0, 10, 0, 0) };
        var methodBlock = new Panel { Width = 185, Height = 68 };
        methodBlock.Controls.Add(new Label { Text = "METODE PEMBAYARAN", AutoSize = true, ForeColor = Color.DimGray, Location = new Point(0, 0) }); _paymentMethod.Items.AddRange(["Tunai", "QRIS", "Debit"]); _paymentMethod.SelectedIndex = 0; _paymentMethod.Location = new Point(0, 24); methodBlock.Controls.Add(_paymentMethod);
        var amountBlock = new Panel { Width = 215, Height = 68 };
        amountBlock.Controls.Add(new Label { Text = "JUMLAH DIBAYAR", AutoSize = true, ForeColor = Color.DimGray, Location = new Point(0, 0) }); _amount.Location = new Point(0, 24); amountBlock.Controls.Add(_amount);
        paymentBar.Controls.Add(methodBlock); paymentBar.Controls.Add(amountBlock); paymentBar.Controls.Add(_consent); paymentBar.Controls.Add(_checkout);
        var review = new Label { Text = "DETAIL PRODUK & VALIDASI", Dock = DockStyle.Top, Height = 30, ForeColor = Color.DimGray, Font = new Font("Segoe UI", 9, FontStyle.Bold) };
        var actionRow = new FlowLayoutPanel { Dock = DockStyle.Top, Height = 44, WrapContents = false, Padding = new Padding(0, 4, 0, 0) };
        _claim.Width = 175;
        _cancelDraft.Margin = new Padding(8, 0, 0, 0);
        _rejectDraft.Margin = new Padding(8, 0, 0, 0);
        actionRow.Controls.Add(_claim); actionRow.Controls.Add(_cancelDraft); actionRow.Controls.Add(_rejectDraft);
        right.Controls.Add(_lines); right.Controls.Add(paymentBar); right.Controls.Add(_validation); right.Controls.Add(_draftInfo); right.Controls.Add(actionRow); right.Controls.Add(review); right.Controls.Add(_draftHeading);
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
        Controls.Add(tabs); Controls.Add(header); Controls.Add(_message);
        _queue.CellFormatting += (_, e) => { if (_queue.Columns[e.ColumnIndex].DataPropertyName == "CurrentTotal" && e.Value is long total) e.Value = Money(total); };
        _lines.CellFormatting += (_, e) => { if (_lines.Columns[e.ColumnIndex].DataPropertyName == "DraftPriceText" && e.RowIndex >= 0 && _detail is not null) e.Value = Money(_detail.Lines[e.RowIndex].DraftPrice); else if (_lines.Columns[e.ColumnIndex].DataPropertyName == "CurrentPriceText" && e.RowIndex >= 0 && _detail is not null) e.Value = Money(_detail.Lines[e.RowIndex].CurrentPrice); else if (_lines.Columns[e.ColumnIndex].DataPropertyName == "StockStatus" && e.RowIndex >= 0 && _detail is not null) { var line = _detail.Lines[e.RowIndex]; e.Value = !line.IsActive ? "Nonaktif" : line.Stock >= line.Quantity ? $"{line.Stock}" : $"Kurang {line.Quantity - line.Stock}"; e.CellStyle.ForeColor = line.IsActive && line.Stock >= line.Quantity ? Color.DarkGreen : Color.Firebrick; } };
    }

    private static void StyleGrid(DataGridView grid)
    {
        grid.EnableHeadersVisualStyles = false;
        grid.ColumnHeadersHeight = 40;
        grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(239, 243, 240);
        grid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(54, 68, 61);
        grid.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9, FontStyle.Bold);
        grid.ColumnHeadersDefaultCellStyle.SelectionBackColor = grid.ColumnHeadersDefaultCellStyle.BackColor;
        grid.DefaultCellStyle.Font = new Font("Segoe UI", 9.5f);
        grid.DefaultCellStyle.ForeColor = Color.FromArgb(43, 53, 48);
        grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(226, 239, 230);
        grid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(35, 65, 48);
        grid.DefaultCellStyle.Padding = new Padding(6);
        grid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(248, 250, 248);
        grid.GridColor = Color.FromArgb(231, 236, 232);
        grid.RowTemplate.Height = 48;
    }
}
