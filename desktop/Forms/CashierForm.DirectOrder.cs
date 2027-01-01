using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm
{
    private readonly FlowLayoutPanel _catalog = new()
    {
        Dock = DockStyle.Fill,
        AutoScroll = true,
        WrapContents = true,
        Padding = new Padding(2),
        BackColor = UiTheme.Surface,
    };
    private readonly DataGridView _cart = new()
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
    private readonly Label _emptyCart = new()
    {
        Text = "Keranjang kosong\r\nPilih produk dari katalog untuk mulai.",
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleCenter,
        ForeColor = UiTheme.TextMuted,
        BackColor = UiTheme.Surface,
    };
    private readonly ComboBox _directCustomer = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly ComboBox _directPaymentMethod = new() { DropDownStyle = ComboBoxStyle.DropDownList, Font = new Font("Segoe UI", 9.5f) };
    private readonly TextBox _directPaid = new() { TextAlign = HorizontalAlignment.Right, Font = new Font("Segoe UI", 10f), BorderStyle = BorderStyle.FixedSingle };
    private readonly TextBox _catalogSearch = new() { PlaceholderText = "Cari nama, SKU, warna, atau kategori…", Font = new Font("Segoe UI", 9.5f) };
    private readonly Button _filterDropdownBtn = new() { Text = "Filter  ▾", AutoSize = true, MinimumSize = new Size(118, 36), Padding = new Padding(12, 0, 12, 0) };
    private readonly ComboBox _filterCategory = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly ComboBox _filterColor = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private readonly ComboBox _filterSize = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill, Font = new Font("Segoe UI", 9.5f) };
    private ToolStripDropDown? _filterPopup;

    private readonly Label _directTotal = new() { AutoSize = false, Font = new Font("Segoe UI", 17f, FontStyle.Bold), ForeColor = UiTheme.Brand, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label _directMessage = new() { Text = "Pilih pelanggan dan tambahkan produk ke pesanan.", Dock = DockStyle.Fill, ForeColor = UiTheme.Label, Font = new Font("Segoe UI", 9f), AutoEllipsis = true, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Button _removeCartLine = new() { Text = "Hapus item", AutoSize = true, MinimumSize = new Size(112, 34), Padding = new Padding(12, 0, 12, 0), Enabled = false };
    private readonly Button _clearCart = new() { Text = "Kosongkan", AutoSize = true, MinimumSize = new Size(112, 34), Padding = new Padding(12, 0, 12, 0), Enabled = false };
    private readonly Button _directCheckout = new() { Text = "Selesaikan pembayaran", Dock = DockStyle.Fill, Enabled = false };
    private Button _refreshCatalog = null!;
    private readonly Button _createCustomer = new() { Text = "+ Pelanggan baru", AutoSize = true, MinimumSize = new Size(148, 34), Padding = new Padding(12, 0, 12, 0) };
    private readonly List<ProductDto> _products = [];
    private readonly List<CustomerDto> _customers = [];
    private readonly Dictionary<string, CartEntry> _cartEntries = new();
    private bool _directOrderLoaded;
    private bool _loadingDirectOrder;

    private TabPage BuildDirectOrderTab()
    {
        _refreshCatalog = UiTheme.CreateRefreshButton(_toolTip, 36);
        BuildFilterDropdown();

        var page = new TabPage("Kasir") { BackColor = UiTheme.PageBack, Padding = new Padding(12) };
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, BackColor = UiTheme.PageBack };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 65));
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 35));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PRODUK", FillWeight = 150 });
        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "QTY", FillWeight = 45 });
        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA", FillWeight = 85 });
        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SUBTOTAL", FillWeight = 100 });
        StyleGrid(_cart);
        _cart.RowTemplate.Height = 54;
        _cart.DefaultCellStyle.WrapMode = DataGridViewTriState.True;

        // Left: Catalog
        var productsPanel = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 4,
            Padding = new Padding(20),
            BackColor = UiTheme.Surface,
            Margin = new Padding(0, 0, 8, 0),
        };
        productsPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        productsPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));   // Heading
        productsPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));   // Hint
        productsPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));   // Toolbar
        productsPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));   // Catalog grid

        var productsHeading = new Label { Text = "Pilih produk", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 16f, FontStyle.Bold), ForeColor = UiTheme.TextDark, TextAlign = ContentAlignment.MiddleLeft };
        var productsHint = new Label { Text = "Atur jumlah di kartu produk, lalu pilih Tambah.", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, TextAlign = ContentAlignment.MiddleLeft };

        var productToolbar = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 4, RowCount = 1, Margin = new Padding(0, 4, 0, 6), BackColor = UiTheme.Surface };
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 8));
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 38));
        productToolbar.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var searchBox = UiTheme.CreateSearchInputBox(_catalogSearch, 36);
        searchBox.Dock = DockStyle.Fill;
        searchBox.Margin = new Padding(0, 1, 10, 1);

        UiTheme.StyleSecondaryButton(_filterDropdownBtn);
        _filterDropdownBtn.Dock = DockStyle.Fill;
        _filterDropdownBtn.Margin = Padding.Empty;
        _filterDropdownBtn.Click += (_, _) => ShowFilterPopup();

        _refreshCatalog.Dock = DockStyle.Fill;
        _refreshCatalog.Margin = Padding.Empty;

        productToolbar.Controls.Add(searchBox, 0, 0);
        productToolbar.Controls.Add(_filterDropdownBtn, 1, 0);
        productToolbar.Controls.Add(_refreshCatalog, 3, 0);

        productsPanel.Controls.Add(productsHeading, 0, 0);
        productsPanel.Controls.Add(productsHint, 0, 1);
        productsPanel.Controls.Add(productToolbar, 0, 2);
        productsPanel.Controls.Add(_catalog, 0, 3);

        // Right: Current Order
        var orderPanel = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 7,
            Padding = new Padding(20),
            BackColor = UiTheme.Surface,
            Margin = new Padding(8, 0, 0, 0),
        };
        orderPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));   // 0: Heading
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 68));   // 1: Customer selector
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));   // 2: Cart grid / empty state
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));   // 3: Cart actions
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 78));   // 4: Total summary box
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 118));  // 5: Payment panel
        orderPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));   // 6: Status message

        var orderHeading = new Label { Text = "Pesanan saat ini", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 16f, FontStyle.Bold), ForeColor = UiTheme.TextDark, TextAlign = ContentAlignment.MiddleLeft };
        var customerPanel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 2, Padding = new Padding(0, 2, 0, 4), Margin = Padding.Empty };
        customerPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        customerPanel.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        customerPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 20));
        customerPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var customerCaption = new Label { Text = "PELANGGAN", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft };
        customerPanel.Controls.Add(customerCaption, 0, 0);
        customerPanel.SetColumnSpan(customerCaption, 2);
        customerPanel.Controls.Add(_directCustomer, 0, 1);
        customerPanel.Controls.Add(_createCustomer, 1, 1);
        _directCustomer.Margin = new Padding(0, 6, 10, 0);
        _createCustomer.Dock = DockStyle.Fill;
        _createCustomer.Margin = new Padding(0, 2, 0, 2);
        UiTheme.StyleSecondaryButton(_createCustomer);

        var cartActions = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false, Padding = new Padding(0, 6, 0, 2), Margin = Padding.Empty };
        cartActions.Controls.Add(_removeCartLine);
        cartActions.Controls.Add(_clearCart);
        UiTheme.StyleSecondaryButton(_removeCartLine);
        UiTheme.StyleSecondaryButton(_clearCart);
        _removeCartLine.Margin = new Padding(0, 0, 8, 0);
        _clearCart.Margin = Padding.Empty;

        var paymentPanel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 3, Padding = new Padding(0, 8, 0, 2), Margin = Padding.Empty };
        paymentPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 45));
        paymentPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 55));
        paymentPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 20));
        paymentBarRowSetup(paymentPanel);

        var totalPanel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Padding = new Padding(14, 8, 14, 8), Margin = new Padding(0, 2, 0, 2), BackColor = UiTheme.BrandSoft };
        totalPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        totalPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 20));
        totalPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var totalCaption = new Label { Text = "TOTAL PESANAN", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = UiTheme.TextMuted, TextAlign = ContentAlignment.MiddleLeft };
        _directTotal.Text = "Rp 0";
        _directTotal.Dock = DockStyle.Fill;
        totalPanel.Controls.Add(totalCaption, 0, 0);
        totalPanel.Controls.Add(_directTotal, 0, 1);

        var cartPanel = new Panel { Dock = DockStyle.Fill, BackColor = UiTheme.Surface, Margin = new Padding(0, 4, 0, 2) };
        cartPanel.Controls.Add(_cart);
        cartPanel.Controls.Add(_emptyCart);
        _emptyCart.BringToFront();

        orderPanel.Controls.Add(orderHeading, 0, 0);
        orderPanel.Controls.Add(customerPanel, 0, 1);
        orderPanel.Controls.Add(cartPanel, 0, 2);
        orderPanel.Controls.Add(cartActions, 0, 3);
        orderPanel.Controls.Add(totalPanel, 0, 4);
        orderPanel.Controls.Add(paymentPanel, 0, 5);
        orderPanel.Controls.Add(_directMessage, 0, 6);

        layout.Controls.Add(productsPanel, 0, 0);
        layout.Controls.Add(orderPanel, 1, 0);
        page.Controls.Add(layout);

        _catalogSearch.TextChanged += (_, _) => RenderCatalog();
        _refreshCatalog.Click += async (_, _) => await LoadDirectOrderDataAsync(force: true);
        _createCustomer.Click += async (_, _) => await CreateCustomerAsync();
        _removeCartLine.Click += (_, _) => RemoveSelectedCartLine();
        _clearCart.Click += (_, _) => ClearDirectCart();
        _cart.SelectionChanged += (_, _) => _removeCartLine.Enabled = _cart.CurrentRow?.Tag is string;
        _directPaymentMethod.SelectedIndexChanged += (_, _) => UpdateDirectPaymentAmount();
        _directCustomer.SelectedIndexChanged += (_, _) => _directCheckout.Enabled = _cartEntries.Count > 0 && _directCustomer.SelectedItem is CustomerDto;
        _directCheckout.Click += async (_, _) => await CompleteDirectOrderAsync();
        _catalog.SizeChanged += (_, _) => RenderCatalog();
        return page;
    }

    private void paymentBarRowSetup(TableLayoutPanel paymentPanel)
    {
        paymentPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));
        paymentPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        paymentPanel.Controls.Add(new Label { Text = "METODE BAYAR", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft }, 0, 0);
        paymentPanel.Controls.Add(new Label { Text = "JUMLAH DIBAYAR", Dock = DockStyle.Fill, ForeColor = UiTheme.TextMuted, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft }, 1, 0);
        _directPaymentMethod.Items.AddRange(["Tunai", "QRIS", "Debit"]);
        _directPaymentMethod.SelectedIndex = 0;
        _directPaymentMethod.Dock = DockStyle.Fill;
        _directPaymentMethod.Margin = new Padding(0, 2, 10, 4);
        _directPaid.Dock = DockStyle.Fill;
        _directPaid.Margin = new Padding(0, 2, 0, 4);
        UiTheme.StylePrimaryButton(_directCheckout, 10f);
        _directCheckout.Margin = new Padding(0, 6, 0, 0);
        paymentPanel.Controls.Add(_directPaymentMethod, 0, 1);
        paymentPanel.Controls.Add(_directPaid, 1, 1);
        paymentPanel.Controls.Add(_directCheckout, 0, 2);
        paymentPanel.SetColumnSpan(_directCheckout, 2);
    }

    private void BuildFilterDropdown()
    {
        var popupContent = new Panel
        {
            Size = new Size(276, 268),
            Padding = new Padding(16, 14, 16, 14),
            BackColor = UiTheme.Surface,
        };
        UiTheme.AddCardBorder(popupContent);

        var grid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 8, BackColor = UiTheme.Surface };
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 22));  // Kategori lbl
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));  // Kategori combo
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // Warna lbl
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));  // Warna combo
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // Ukuran lbl
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));  // Ukuran combo
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 10));  // Spacer
        grid.RowStyles.Add(new RowStyle(SizeType.Percent, 100));  // Actions

        grid.Controls.Add(new Label { Text = "KATEGORI", Dock = DockStyle.Fill, ForeColor = UiTheme.Label, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft }, 0, 0);
        grid.Controls.Add(_filterCategory, 0, 1);
        grid.Controls.Add(new Label { Text = "WARNA", Dock = DockStyle.Fill, ForeColor = UiTheme.Label, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft }, 0, 2);
        grid.Controls.Add(_filterColor, 0, 3);
        grid.Controls.Add(new Label { Text = "UKURAN", Dock = DockStyle.Fill, ForeColor = UiTheme.Label, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), TextAlign = ContentAlignment.BottomLeft }, 0, 4);
        grid.Controls.Add(_filterSize, 0, 5);

        var btnRow = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = Padding.Empty };
        btnRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 48));
        btnRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 52));
        btnRow.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var resetBtn = new Button { Text = "Reset", Dock = DockStyle.Fill, Margin = new Padding(0, 0, 6, 0) };
        UiTheme.StyleSecondaryButton(resetBtn);
        resetBtn.Click += (_, _) =>
        {
            if (_filterCategory.Items.Count > 0) _filterCategory.SelectedIndex = 0;
            if (_filterColor.Items.Count > 0) _filterColor.SelectedIndex = 0;
            if (_filterSize.Items.Count > 0) _filterSize.SelectedIndex = 0;
            UpdateFilterButtonLabel();
            RenderCatalog();
        };

        var applyBtn = new Button { Text = "Terapkan", Dock = DockStyle.Fill, Margin = new Padding(6, 0, 0, 0) };
        UiTheme.StylePrimaryButton(applyBtn, 9f);
        applyBtn.Click += (_, _) =>
        {
            UpdateFilterButtonLabel();
            RenderCatalog();
            _filterPopup?.Close();
        };

        btnRow.Controls.Add(resetBtn, 0, 0);
        btnRow.Controls.Add(applyBtn, 1, 0);
        grid.Controls.Add(btnRow, 0, 7);

        popupContent.Controls.Add(grid);

        _filterCategory.SelectedIndexChanged += (_, _) => { UpdateFilterButtonLabel(); RenderCatalog(); };
        _filterColor.SelectedIndexChanged += (_, _) => { UpdateFilterButtonLabel(); RenderCatalog(); };
        _filterSize.SelectedIndexChanged += (_, _) => { UpdateFilterButtonLabel(); RenderCatalog(); };

        var host = new ToolStripControlHost(popupContent) { Margin = Padding.Empty, Padding = Padding.Empty, AutoSize = false, Size = popupContent.Size };
        _filterPopup = new ToolStripDropDown { Padding = Padding.Empty, Margin = Padding.Empty, DropShadowEnabled = true };
        _filterPopup.Items.Add(host);
    }

    private void ShowFilterPopup()
    {
        if (_filterPopup is null) return;
        _filterPopup.Show(_filterDropdownBtn, new Point(0, _filterDropdownBtn.Height + 4));
    }

    private void UpdateFilterButtonLabel()
    {
        var active = 0;
        if (_filterCategory.SelectedIndex > 0) active++;
        if (_filterColor.SelectedIndex > 0) active++;
        if (_filterSize.SelectedIndex > 0) active++;
        _filterDropdownBtn.Text = active > 0 ? $"Filter ({active})  ▾" : "Filter  ▾";
        _filterDropdownBtn.BackColor = active > 0 ? UiTheme.BrandSoft : UiTheme.Surface;
        _filterDropdownBtn.ForeColor = active > 0 ? UiTheme.Brand : UiTheme.Label;
    }

    private async Task LoadDirectOrderDataAsync(bool force = false)
    {
        if (_loadingDirectOrder || (_directOrderLoaded && !force)) return;
        _loadingDirectOrder = true;
        _refreshCatalog.Enabled = false;
        _directMessage.Text = "Memuat katalog dan pelanggan…";
        try
        {
            var productsTask = _api.GetAllPagesAsync<ProductDto>("produk", "status=aktif");
            var customersTask = _api.GetAllPagesAsync<CustomerDto>("pelanggan");
            await Task.WhenAll(productsTask, customersTask);
            _products.Clear();
            _products.AddRange(productsTask.Result);
            _customers.Clear();
            _customers.AddRange(customersTask.Result);

            PopulateFilterCombo(_filterCategory, "Semua kategori", _products.Select(p => p.Category));
            PopulateFilterCombo(_filterColor, "Semua warna", _products.Select(p => p.Color));
            PopulateFilterCombo(_filterSize, "Semua ukuran", _products.Select(p => p.Size));
            UpdateFilterButtonLabel();

            foreach (var entry in _cartEntries.Values)
            {
                var refreshed = _products.FirstOrDefault(product => product.Id == entry.Product.Id);
                if (refreshed is not null) entry.Product = refreshed;
            }
            BindCustomers(_directCustomer.SelectedValue as string);
            RenderCatalog();
            RefreshCart();
            _directOrderLoaded = true;
            _directMessage.Text = "Katalog dan pelanggan siap. Pilih item untuk membuat pesanan.";
            _directMessage.ForeColor = UiTheme.Label;
        }
        catch (Exception ex)
        {
            _directMessage.Text = ex.Message;
            _directMessage.ForeColor = UiTheme.Danger;
        }
        finally
        {
            _loadingDirectOrder = false;
            _refreshCatalog.Enabled = true;
        }
    }

    private static void PopulateFilterCombo(ComboBox combo, string allLabel, IEnumerable<string> values)
    {
        var previous = combo.SelectedItem as string;
        combo.Items.Clear();
        combo.Items.Add(allLabel);
        combo.Items.AddRange(values
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Distinct(StringComparer.CurrentCultureIgnoreCase)
            .OrderBy(v => v, StringComparer.CurrentCultureIgnoreCase)
            .Cast<object>()
            .ToArray());
        combo.SelectedItem = previous is not null && combo.Items.Contains(previous) ? previous : allLabel;
    }

    private void BindCustomers(string? selectedId = null)
    {
        _directCustomer.DataSource = null;
        _directCustomer.DisplayMember = nameof(CustomerDto.Name);
        _directCustomer.ValueMember = nameof(CustomerDto.Id);
        _directCustomer.DataSource = _customers.OrderBy(customer => customer.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
        if (!string.IsNullOrWhiteSpace(selectedId)) _directCustomer.SelectedValue = selectedId;
        if (_directCustomer.SelectedIndex < 0 && _directCustomer.Items.Count > 0) _directCustomer.SelectedIndex = 0;
    }

    private void RenderCatalog()
    {
        var search = _catalogSearch.Text.Trim();
        var category = _filterCategory.SelectedItem as string;
        var color = _filterColor.SelectedItem as string;
        var size = _filterSize.SelectedItem as string;
        var filtered = _products.Where(product =>
                string.IsNullOrWhiteSpace(search)
                || product.Name.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Sku.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Category.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Color.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Size.Contains(search, StringComparison.CurrentCultureIgnoreCase))
            .Where(product => _filterCategory.SelectedIndex <= 0
                || string.Equals(product.Category, category, StringComparison.CurrentCultureIgnoreCase))
            .Where(product => _filterColor.SelectedIndex <= 0
                || string.Equals(product.Color, color, StringComparison.CurrentCultureIgnoreCase))
            .Where(product => _filterSize.SelectedIndex <= 0
                || string.Equals(product.Size, size, StringComparison.CurrentCultureIgnoreCase))
            .ToList();

        _catalog.SuspendLayout();
        _catalog.Controls.Clear();
        var cardWidth = Math.Max(195, Math.Min(245, (_catalog.ClientSize.Width - 48) / Math.Max(1, _catalog.ClientSize.Width / 220)));
        foreach (var product in filtered)
        {
            var card = new Panel
            {
                Width = cardWidth,
                Height = 356,
                Margin = new Padding(6),
                Padding = new Padding(12),
                BackColor = UiTheme.Surface,
                BorderStyle = BorderStyle.FixedSingle,
                Tag = product,
            };
            var cardContents = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 8, Margin = Padding.Empty };
            cardContents.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            foreach (var rowHeight in new[] { 20, 112, 40, 24, 34, 28, 22, 40 })
                cardContents.RowStyles.Add(new RowStyle(SizeType.Absolute, rowHeight));

            var categoryLabel = new Label
            {
                Text = string.IsNullOrWhiteSpace(product.Category) ? "PRODUK" : product.Category.ToUpperInvariant(),
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 8f, FontStyle.Bold),
                ForeColor = UiTheme.TextMuted,
                AutoEllipsis = true,
            };
            var productImage = new PictureBox
            {
                Image = GetProductThumbnail(product.Id, product.Category, product.ImageData, 190, 112),
                Dock = DockStyle.Fill,
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Color.FromArgb(245, 247, 245),
                Margin = new Padding(0, 0, 0, 6),
            };
            var nameLabel = new Label
            {
                Text = product.Name,
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = UiTheme.TextDark,
                AutoEllipsis = true,
            };
            var variantLabel = new Label
            {
                Text = $"{product.Color} · {product.Size}  |  {product.Sku}",
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = UiTheme.TextMuted,
                AutoEllipsis = true,
            };
            var quantityPanel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0, 2, 0, 2) };
            quantityPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            quantityPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 72));
            quantityPanel.Controls.Add(new Label
            {
                Text = "Jumlah",
                Dock = DockStyle.Fill,
                TextAlign = ContentAlignment.MiddleLeft,
                ForeColor = UiTheme.Label,
            }, 0, 0);
            var quantitySelector = new NumericUpDown
            {
                Minimum = 1,
                Maximum = Math.Max(1, Math.Min(100, product.Stock)),
                Value = 1,
                Dock = DockStyle.Fill,
                Enabled = product.IsActive && product.Stock > 0,
                Margin = Padding.Empty,
            };
            quantityPanel.Controls.Add(quantitySelector, 1, 0);

            var priceLabel = new Label
            {
                Text = Money(product.Price),
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 11f, FontStyle.Bold),
                ForeColor = UiTheme.Brand,
                TextAlign = ContentAlignment.MiddleLeft,
            };
            var stockLabel = new Label
            {
                Text = !product.IsActive ? "Produk nonaktif" : product.Stock > 0 ? $"Stok tersedia: {product.Stock}" : "Stok habis",
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = product.IsActive && product.Stock > 0 ? UiTheme.Brand : UiTheme.Danger,
                TextAlign = ContentAlignment.MiddleLeft,
            };
            var addButton = new Button
            {
                Text = product.Stock > 0 ? "+ Tambah" : "Stok habis",
                Dock = DockStyle.Fill,
                Enabled = product.IsActive && product.Stock > 0,
                Margin = new Padding(0, 4, 0, 0),
            };
            UiTheme.StylePrimaryButton(addButton, 9f);
            addButton.Click += (_, _) => AddProductToCart(product, (int)quantitySelector.Value);

            cardContents.Controls.Add(categoryLabel, 0, 0);
            cardContents.Controls.Add(productImage, 0, 1);
            cardContents.Controls.Add(nameLabel, 0, 2);
            cardContents.Controls.Add(variantLabel, 0, 3);
            cardContents.Controls.Add(quantityPanel, 0, 4);
            cardContents.Controls.Add(priceLabel, 0, 5);
            cardContents.Controls.Add(stockLabel, 0, 6);
            cardContents.Controls.Add(addButton, 0, 7);
            card.Controls.Add(cardContents);
            _catalog.Controls.Add(card);
        }
        if (filtered.Count == 0)
        {
            _catalog.Controls.Add(new Label
            {
                Text = _products.Count == 0 ? "Katalog belum memiliki produk." : "Tidak ada produk yang cocok dengan pencarian atau filter.",
                AutoSize = true,
                ForeColor = UiTheme.TextMuted,
                Margin = new Padding(10, 14, 0, 0),
            });
        }
        _catalog.ResumeLayout();
    }

    private void AddProductToCart(ProductDto product, int quantity)
    {
        if (!product.IsActive || product.Stock < 1)
        {
            _directMessage.Text = "Produk tidak aktif atau stoknya habis.";
            _directMessage.ForeColor = UiTheme.Danger;
            return;
        }
        var existingQuantity = _cartEntries.TryGetValue(product.Id, out var existing) ? existing.Quantity : 0;
        if (existingQuantity + quantity > product.Stock)
        {
            _directMessage.Text = $"Stok {product.Name} hanya {product.Stock}; jumlah di keranjang tidak boleh melebihi stok.";
            _directMessage.ForeColor = UiTheme.Danger;
            return;
        }
        if (existing is null) _cartEntries.Add(product.Id, new CartEntry(product, quantity));
        else existing.Quantity += quantity;
        RefreshCart();
        _directMessage.Text = $"{product.Name} × {quantity} ditambahkan ke pesanan.";
        _directMessage.ForeColor = UiTheme.Brand;
    }

    private void RefreshCart()
    {
        _cart.Rows.Clear();
        long total = 0;
        foreach (var entry in _cartEntries.Values)
        {
            var subtotal = checked(entry.Product.Price * entry.Quantity);
            total = checked(total + subtotal);
            var index = _cart.Rows.Add($"{entry.Product.Name}\r\n{entry.Product.Sku}", entry.Quantity, Money(entry.Product.Price), Money(subtotal));
            _cart.Rows[index].Tag = entry.Product.Id;
        }
        if (_cart.Rows.Count > 0) _cart.CurrentCell = _cart.Rows[0].Cells[0];
        _directTotal.Text = Money(total);
        _cart.Visible = _cartEntries.Count > 0;
        _emptyCart.Visible = _cartEntries.Count == 0;
        _directPaid.Text = total.ToString();
        _directCheckout.Enabled = _cartEntries.Count > 0 && _directCustomer.SelectedItem is CustomerDto;
        _removeCartLine.Enabled = _cart.CurrentRow?.Tag is string;
        _clearCart.Enabled = _cartEntries.Count > 0;
    }

    private void RemoveSelectedCartLine()
    {
        if (_cart.CurrentRow?.Tag is not string productId) return;
        _cartEntries.Remove(productId);
        RefreshCart();
    }

    private void ClearDirectCart()
    {
        if (_cartEntries.Count > 0
            && MessageBox.Show("Kosongkan semua item pada pesanan langsung ini?", "Kosongkan pesanan", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes)
        {
            return;
        }
        _cartEntries.Clear();
        RefreshCart();
        _directMessage.Text = "Pesanan langsung dikosongkan; draft antrean tidak terpengaruh.";
        _directMessage.ForeColor = UiTheme.Label;
    }

    private void UpdateDirectPaymentAmount()
    {
        if (_directPaymentMethod.SelectedItem?.ToString() != "Tunai")
        {
            _directPaid.Text = GetDirectTotal().ToString();
        }
    }

    private long GetDirectTotal() => _cartEntries.Values.Aggregate(
        0L,
        (total, entry) => checked(total + checked(entry.Product.Price * entry.Quantity)));

    private async Task CreateCustomerAsync()
    {
        using var form = new CustomerCreateForm(_api);
        if (form.ShowDialog(this) != DialogResult.OK || form.CreatedCustomer is null) return;
        _customers.Add(form.CreatedCustomer);
        BindCustomers(form.CreatedCustomer.Id);
        _directCheckout.Enabled = _cartEntries.Count > 0;
        _directMessage.Text = $"Pelanggan {form.CreatedCustomer.Name} ditambahkan dan dipilih.";
        _directMessage.ForeColor = UiTheme.Brand;
    }

    private async Task CompleteDirectOrderAsync()
    {
        if (_directCustomer.SelectedItem is not CustomerDto customer || _cartEntries.Count == 0) return;
        if (!long.TryParse(_directPaid.Text.Trim(), out var paid) || paid < 0)
        {
            _directMessage.Text = "Masukkan jumlah pembayaran dalam angka rupiah.";
            _directMessage.ForeColor = UiTheme.Danger;
            return;
        }
        var method = _directPaymentMethod.SelectedItem?.ToString() ?? "Tunai";
        var total = GetDirectTotal();
        if (method == "Tunai" && paid < total)
        {
            _directMessage.Text = "Jumlah uang tunai belum mencukupi total.";
            _directMessage.ForeColor = UiTheme.Danger;
            return;
        }
        if (method != "Tunai" && paid != total)
        {
            _directMessage.Text = "Pembayaran QRIS dan Debit harus sama dengan total.";
            _directMessage.ForeColor = UiTheme.Danger;
            return;
        }

        _directCheckout.Enabled = false;
        _directMessage.Text = "Menyimpan transaksi dan memperbarui stok…";
        _directMessage.ForeColor = Color.DimGray;
        try
        {
            var sale = await _api.PostAsync<SaleDto>("penjualan/checkout-langsung", new
            {
                id_pelanggan = customer.Id,
                metode_bayar = method,
                jumlah_bayar = paid,
                total_disetujui = total,
                detail = _cartEntries.Values.Select(entry => new { id_produk = entry.Product.Id, qty = entry.Quantity }).ToArray(),
            });
            _lastSale = sale;
            _receiptCustomer = customer.Name;
            _receiptLines.Clear();
            _receiptLines.AddRange(_cartEntries.Values.Select(entry => new ReceiptLine(
                entry.Product.Name,
                entry.Product.Sku,
                $"{entry.Product.Color}/{entry.Product.Size}",
                entry.Quantity,
                entry.Product.Price)));
            ShowReceipt();
            _cartEntries.Clear();
            _directOrderLoaded = false;
            RefreshCart();
            await LoadDirectOrderDataAsync(force: true);
            _directMessage.Text = _directOrderLoaded
                ? $"Pesanan {sale.Number} berhasil diselesaikan."
                : $"Pesanan {sale.Number} berhasil, tetapi katalog gagal dimuat ulang: {_directMessage.Text}";
            _directMessage.ForeColor = _directOrderLoaded ? UiTheme.Brand : UiTheme.Danger;
        }
        catch (Exception ex)
        {
            _directMessage.Text = ex.Message;
            _directMessage.ForeColor = UiTheme.Danger;
        }
        finally
        {
            _directCheckout.Enabled = _cartEntries.Count > 0 && _directCustomer.SelectedItem is CustomerDto;
        }
    }

    private sealed class CartEntry(ProductDto product, int quantity)
    {
        public ProductDto Product { get; set; } = product;
        public int Quantity { get; set; } = quantity;
    }
}
