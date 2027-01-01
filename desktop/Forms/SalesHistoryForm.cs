using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class SalesHistoryForm : Form
{
    private readonly ApiClient _api;
    private readonly ToolTip _toolTip = new();
    private readonly DataGridView _grid = new()
    {
        Dock = DockStyle.Fill,
        ReadOnly = true,
        AllowUserToAddRows = false,
        AllowUserToDeleteRows = false,
        AutoGenerateColumns = false,
        SelectionMode = DataGridViewSelectionMode.FullRowSelect,
        MultiSelect = false,
        RowHeadersVisible = false,
        BackgroundColor = UiTheme.Surface,
        BorderStyle = BorderStyle.None,
        AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
    };
    private readonly TextBox _search = new() { PlaceholderText = "Cari transaksi, pelanggan, kasir…", Font = new Font("Segoe UI", 9.5f) };
    private readonly ComboBox _status = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly DateTimePicker _from = new() { Format = DateTimePickerFormat.Short, ShowCheckBox = true, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly DateTimePicker _to = new() { Format = DateTimePickerFormat.Short, ShowCheckBox = true, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly Label _summary = new() { Dock = DockStyle.Bottom, Height = 44, Padding = new Padding(18, 10, 18, 0), ForeColor = UiTheme.Brand, Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), BackColor = UiTheme.PageBack };
    private readonly Button _refresh;
    private List<SaleDto> _sales = [];

    public SalesHistoryForm(ApiClient api)
    {
        _api = api;
        _refresh = UiTheme.CreateRefreshButton(_toolTip, 36);
        Text = "BeYou | Riwayat Penjualan";
        StartPosition = FormStartPosition.CenterParent;
        Size = new Size(1220, 740);
        MinimumSize = new Size(980, 580);
        BackColor = UiTheme.PageBack;
        Font = new Font("Segoe UI", 9.5f);
        BuildUi();
        Shown += async (_, _) => await LoadSalesAsync();
    }

    private void BuildUi()
    {
        var topPanel = new Panel { Dock = DockStyle.Top, Height = 122, BackColor = UiTheme.Surface, Padding = new Padding(20, 14, 20, 12) };
        var heading = new Label
        {
            Text = "Riwayat Penjualan",
            Dock = DockStyle.Top,
            Height = 42,
            Font = new Font("Segoe UI", 18f, FontStyle.Bold),
            ForeColor = UiTheme.Brand,
            TextAlign = ContentAlignment.MiddleLeft,
        };

        var toolbar = new TableLayoutPanel
        {
            Dock = DockStyle.Bottom,
            Height = 44,
            ColumnCount = 8,
            RowCount = 1,
            BackColor = UiTheme.Surface,
            Padding = new Padding(0, 4, 0, 2),
        };
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));   // 0: Search box
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 165));  // 1: Status
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));       // 2: "Dari"
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 160));  // 3: From picker
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));       // 4: "Sampai"
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 160));  // 5: To picker
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 10));   // 6: Spacer
        toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 38));   // 7: Refresh icon
        toolbar.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var searchBox = UiTheme.CreateSearchInputBox(_search, 36);
        searchBox.Dock = DockStyle.Fill;
        searchBox.Margin = new Padding(0, 1, 12, 1);

        _status.Items.AddRange(["Semua status", "Selesai", "Tertunda", "Dibatalkan"]);
        _status.SelectedIndex = 0;
        _status.Margin = new Padding(0, 3, 12, 0);

        var fromLbl = new Label { Text = "Dari", AutoSize = true, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = UiTheme.Label, Padding = new Padding(0, 0, 6, 0) };
        var toLbl = new Label { Text = "Sampai", AutoSize = true, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = UiTheme.Label, Padding = new Padding(10, 0, 6, 0) };
        _from.Margin = new Padding(0, 4, 0, 0);
        _to.Margin = new Padding(0, 4, 0, 0);
        _refresh.Dock = DockStyle.Fill;
        _refresh.Margin = Padding.Empty;

        toolbar.Controls.Add(searchBox, 0, 0);
        toolbar.Controls.Add(_status, 1, 0);
        toolbar.Controls.Add(fromLbl, 2, 0);
        toolbar.Controls.Add(_from, 3, 0);
        toolbar.Controls.Add(toLbl, 4, 0);
        toolbar.Controls.Add(_to, 5, 0);
        toolbar.Controls.Add(_refresh, 7, 0);

        topPanel.Controls.Add(toolbar);
        topPanel.Controls.Add(heading);

        UiTheme.StyleGrid(_grid);
        _grid.RowTemplate.Height = 44;
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "NO. TRANSAKSI", DataPropertyName = "Number", FillWeight = 105 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "TANGGAL", DataPropertyName = "DateText", FillWeight = 115 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PELANGGAN", DataPropertyName = "CustomerName", FillWeight = 125 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "KASIR", DataPropertyName = "CashierName", FillWeight = 105 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "METODE", DataPropertyName = "PaymentMethod", FillWeight = 70 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "TOTAL", DataPropertyName = "TotalText", FillWeight = 95 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "STATUS", DataPropertyName = "Status", FillWeight = 75 });

        _grid.CellDoubleClick += (_, e) => { if (e.RowIndex >= 0 && _grid.Rows[e.RowIndex].Tag is SaleDto sale) _ = ShowDetailAsync(sale); };
        _search.TextChanged += (_, _) => ApplyFilters();
        _status.SelectedIndexChanged += (_, _) => ApplyFilters();
        _from.ValueChanged += (_, _) => ApplyFilters();
        _to.ValueChanged += (_, _) => ApplyFilters();
        _refresh.Click += async (_, _) => await LoadSalesAsync();

        var gridWrap = new Panel { Dock = DockStyle.Fill, Padding = new Padding(16, 12, 16, 4), BackColor = UiTheme.PageBack };
        var gridCard = new Panel { Dock = DockStyle.Fill, BackColor = UiTheme.Surface, Padding = new Padding(1) };
        UiTheme.AddCardBorder(gridCard);
        gridCard.Controls.Add(_grid);
        gridWrap.Controls.Add(gridCard);

        Controls.Add(gridWrap);
        Controls.Add(_summary);
        Controls.Add(topPanel);
    }

    private async Task LoadSalesAsync()
    {
        _refresh.Enabled = false;
        try { _sales = await _api.GetAsync<List<SaleDto>>("penjualan"); ApplyFilters(); }
        catch (Exception ex) { MessageBox.Show(this, ex.Message, "Gagal memuat riwayat", MessageBoxButtons.OK, MessageBoxIcon.Error); }
        finally { _refresh.Enabled = true; }
    }

    private void ApplyFilters()
    {
        var query = _search.Text.Trim();
        var status = _status.SelectedItem as string;
        var filtered = _sales.Where(s =>
                (string.IsNullOrWhiteSpace(query)
                 || s.Number.Contains(query, StringComparison.CurrentCultureIgnoreCase)
                 || s.CustomerName.Contains(query, StringComparison.CurrentCultureIgnoreCase)
                 || s.CashierName.Contains(query, StringComparison.CurrentCultureIgnoreCase))
                && (status == "Semua status" || string.IsNullOrWhiteSpace(status) || s.Status == status)
                && (!_from.Checked || (DateTime.TryParse(s.Date, out var d1) && d1.Date >= _from.Value.Date))
                && (!_to.Checked || (DateTime.TryParse(s.Date, out var d2) && d2.Date <= _to.Value.Date)))
            .OrderByDescending(s => s.Date)
            .ToList();
        _grid.DataSource = filtered.Select(s => new SaleRow(s)).ToList();
        for (var i = 0; i < _grid.Rows.Count && i < filtered.Count; i++) _grid.Rows[i].Tag = filtered[i];
        var revenue = filtered.Where(s => s.Status == "Selesai").Sum(s => s.Total);
        _summary.Text = $"Menampilkan {filtered.Count} dari {_sales.Count} transaksi     •     Omzet transaksi selesai: {Money(revenue)}";
    }

    private async Task ShowDetailAsync(SaleDto selected)
    {
        try
        {
            var sale = await _api.GetAsync<SaleDto>($"penjualan/{selected.Id}");
            var lines = sale.Details.Select(d => $"{d.ProductName}  ({d.Sku})\r\n{d.Quantity} x {Money(d.UnitPrice)} = {Money(d.Subtotal)}");
            var text = $"Transaksi : {sale.Number}\r\nTanggal   : {sale.Date}\r\nPelanggan : {sale.CustomerName}\r\nKasir     : {sale.CashierName}\r\nMetode    : {sale.PaymentMethod}\r\nStatus    : {sale.Status}\r\n\r\n{string.Join("\r\n\r\n", lines)}\r\n\r\nTOTAL     : {Money(sale.Total)}\r\nDIBAYAR   : {Money(sale.Paid)}\r\nKEMBALIAN : {Money(Math.Max(0, sale.Paid - sale.Total))}";
            MessageBox.Show(this, text, "Detail transaksi", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
        catch (Exception ex) { MessageBox.Show(this, ex.Message, "Gagal memuat detail", MessageBoxButtons.OK, MessageBoxIcon.Error); }
    }

    private static string Money(long value) => "Rp " + value.ToString("N0", CultureInfo.GetCultureInfo("id-ID"));

    private sealed class SaleRow
    {
        public string Number { get; }
        public string DateText { get; }
        public string CustomerName { get; }
        public string CashierName { get; }
        public string PaymentMethod { get; }
        public string TotalText { get; }
        public string Status { get; }

        public SaleRow(SaleDto sale)
        {
            Number = sale.Number;
            DateText = DateTime.TryParse(sale.Date, out var date) ? date.ToString("dd MMM yyyy HH:mm", CultureInfo.GetCultureInfo("id-ID")) : sale.Date;
            CustomerName = sale.CustomerName;
            CashierName = sale.CashierName;
            PaymentMethod = sale.PaymentMethod;
            TotalText = Money(sale.Total);
            Status = sale.Status;
        }
    }
}
