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
        BackColor = Color.White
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
        BackgroundColor = Color.White,
        BorderStyle = BorderStyle.None,
        AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill
    };
    private readonly Label _emptyCart = new()
    {
        Text = "Keranjang kosong\r\nPilih produk dari katalog untuk mulai.",
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleCenter,
        ForeColor = Color.FromArgb(116, 128, 121),
        BackColor = Color.White
    };
    private readonly ComboBox _directCustomer = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill };
    private readonly ComboBox _directPaymentMethod = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 145 };
    private readonly TextBox _directPaid = new() { Width = 160, TextAlign = HorizontalAlignment.Right };
    private readonly TextBox _catalogSearch = new() { PlaceholderText = "Cari nama, SKU, warna, atau kategori…", Dock = DockStyle.Top };
    private readonly ComboBox _catalogCategory = new() { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill };
    private readonly Label _directTotal = new() { AutoSize = false, Font = new Font("Segoe UI", 13, FontStyle.Bold), ForeColor = Color.FromArgb(35, 80, 67), TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label _directMessage = new() { Text = "Pilih pelanggan dan tambahkan produk ke pesanan.", Dock = DockStyle.Bottom, Height = 42, ForeColor = Color.FromArgb(71, 85, 75), AutoEllipsis = true };
    private readonly Button _removeCartLine = new() { Text = "Hapus item", Width = 100, Height = 32, Enabled = false };
    private readonly Button _clearCart = new() { Text = "Kosongkan", Width = 100, Height = 32, Enabled = false };
    private readonly Button _directCheckout = new() { Text = "Selesaikan pembayaran", Width = 190, Height = 38, Enabled = false };
    private readonly Button _refreshCatalog = new() { Text = "Muat ulang", Width = 120, Height = 34 };
    private readonly Button _createCustomer = new() { Text = "+ Pelanggan baru", Width = 145, Height = 34 };
    private readonly List<ProductDto> _products = [];
    private readonly List<CustomerDto> _customers = [];
    private readonly Dictionary<string, CartEntry> _cartEntries = new();
    private bool _directOrderLoaded;
    private bool _loadingDirectOrder;

    private TabPage BuildDirectOrderTab()
    {
        var page = new TabPage("Kasir") { BackColor = Color.FromArgb(244, 246, 244), Padding = new Padding(10) };
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, BackColor = Color.FromArgb(246, 247, 242) };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 41));
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 59));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "PRODUK", FillWeight = 150 });
        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "QTY", FillWeight = 45 });
        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "HARGA", FillWeight = 85 });
        _cart.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "SUBTOTAL", FillWeight = 100 });
        StyleGrid(_cart);
        _cart.RowTemplate.Height = 54;
        _cart.DefaultCellStyle.WrapMode = DataGridViewTriState.True;

        var productsPanel = new Panel { Dock = DockStyle.Fill, Padding = new Padding(18), BackColor = Color.White, Margin = new Padding(8, 0, 0, 0) };
        var productsHeading = new Label { Text = "Pilih produk", Dock = DockStyle.Top, Height = 34, Font = new Font("Segoe UI", 16, FontStyle.Bold), ForeColor = Color.FromArgb(31, 51, 46) };
        var productsHint = new Label { Text = "Atur jumlah di kartu produk, lalu pilih Tambah.", Dock = DockStyle.Top, Height = 26, ForeColor = Color.FromArgb(105, 117, 111) };
        var productToolbar = new TableLayoutPanel { Dock = DockStyle.Top, Height = 42, ColumnCount = 3, RowCount = 1, Margin = new Padding(0, 4, 0, 8) };
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 150));
        productToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 120));
        _catalogSearch.Margin = new Padding(0, 4, 10, 4);
        _catalogCategory.Margin = new Padding(0, 4, 10, 4);
        productToolbar.Controls.Add(_catalogSearch, 0, 0);
        productToolbar.Controls.Add(_catalogCategory, 1, 0);
        _refreshCatalog.Dock = DockStyle.Fill;
        _refreshCatalog.Margin = new Padding(0, 4, 0, 4);
        StyleActionButton(_refreshCatalog, secondary: true);
        productToolbar.Controls.Add(_refreshCatalog, 2, 0);

        productsPanel.Controls.Add(_catalog);
        productsPanel.Controls.Add(productsHint);
        productsPanel.Controls.Add(productToolbar);
        productsPanel.Controls.Add(productsHeading);

        var orderPanel = new Panel { Dock = DockStyle.Fill, Padding = new Padding(18), BackColor = Color.White, Margin = new Padding(0, 0, 8, 0) };
        var orderHeading = new Label { Text = "Pesanan saat ini", Dock = DockStyle.Top, Height = 38, Font = new Font("Segoe UI", 16, FontStyle.Bold), ForeColor = Color.FromArgb(31, 51, 46) };
        var customerPanel = new TableLayoutPanel { Dock = DockStyle.Top, Height = 72, ColumnCount = 2, RowCount = 2, Padding = new Padding(0, 4, 0, 6) };
        customerPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        customerPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 145));
        customerPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 22));
        customerPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        customerPanel.Controls.Add(new Label { Text = "PELANGGAN", Dock = DockStyle.Fill, ForeColor = Color.FromArgb(105, 117, 111), Font = new Font("Segoe UI", 8.5f, FontStyle.Bold) }, 0, 0);
        customerPanel.SetColumnSpan(customerPanel.GetControlFromPosition(0, 0)!, 2);
        customerPanel.Controls.Add(_directCustomer, 0, 1);
        customerPanel.Controls.Add(_createCustomer, 1, 1);
        _directCustomer.Margin = new Padding(0, 2, 10, 0);
        _createCustomer.Dock = DockStyle.Fill;
        _createCustomer.Margin = new Padding(0, 0, 0, 0);
        StyleActionButton(_createCustomer, secondary: true);

        var cartActions = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 48, WrapContents = false, Padding = new Padding(0, 8, 0, 0) };
        cartActions.Controls.Add(_removeCartLine);
        cartActions.Controls.Add(_clearCart);
        StyleActionButton(_removeCartLine, secondary: true);
        StyleActionButton(_clearCart, secondary: true);
        _removeCartLine.Margin = new Padding(0, 0, 8, 0);
        _clearCart.Margin = new Padding(0, 0, 0, 0);

        var paymentPanel = new TableLayoutPanel { Dock = DockStyle.Bottom, Height = 145, ColumnCount = 2, RowCount = 3, Padding = new Padding(0, 8, 0, 0) };
        paymentPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        paymentPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        paymentPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 20));
        paymentPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));
        paymentPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        paymentPanel.Controls.Add(new Label { Text = "METODE BAYAR", Dock = DockStyle.Fill, ForeColor = Color.FromArgb(105, 117, 111), Font = new Font("Segoe UI", 8.5f, FontStyle.Bold) }, 0, 0);
        paymentPanel.Controls.Add(new Label { Text = "JUMLAH DIBAYAR", Dock = DockStyle.Fill, ForeColor = Color.FromArgb(105, 117, 111), Font = new Font("Segoe UI", 8.5f, FontStyle.Bold) }, 1, 0);
        _directPaymentMethod.Items.AddRange(["Tunai", "QRIS", "Debit"]);
        _directPaymentMethod.SelectedIndex = 0;
        _directPaymentMethod.Dock = DockStyle.Fill;
        _directPaymentMethod.Margin = new Padding(0, 0, 8, 8);
        _directPaid.Dock = DockStyle.Fill;
        _directPaid.Margin = new Padding(0, 0, 0, 8);
        StyleActionButton(_directCheckout);
        _directCheckout.Dock = DockStyle.Fill;
        _directCheckout.Height = 38;
        _directCheckout.Margin = new Padding(0, 4, 0, 0);
        paymentPanel.Controls.Add(_directPaymentMethod, 0, 1);
        paymentPanel.Controls.Add(_directPaid, 1, 1);
        paymentPanel.Controls.Add(_directCheckout, 0, 2);
        paymentPanel.SetColumnSpan(_directCheckout, 2);

        var totalPanel = new TableLayoutPanel { Dock = DockStyle.Bottom, Height = 68, ColumnCount = 1, RowCount = 2, Padding = new Padding(12, 6, 12, 6), BackColor = Color.FromArgb(239, 246, 241) };
        totalPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        totalPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 18));
        totalPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var totalCaption = new Label { Text = "TOTAL PESANAN", Dock = DockStyle.Fill, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = Color.FromArgb(92, 111, 101), TextAlign = ContentAlignment.MiddleLeft };
        _directTotal.Font = new Font("Segoe UI", 17, FontStyle.Bold);
        _directTotal.ForeColor = Color.FromArgb(31, 87, 64);
        _directTotal.Text = "Rp 0";
        _directTotal.Dock = DockStyle.Fill;
        totalPanel.Controls.Add(totalCaption, 0, 0);
        totalPanel.Controls.Add(_directTotal, 0, 1);

        var cartPanel = new Panel { Dock = DockStyle.Fill, BackColor = Color.White };
        cartPanel.Controls.Add(_cart);
        cartPanel.Controls.Add(_emptyCart);
        _emptyCart.BringToFront();
        orderPanel.Controls.Add(cartPanel);
        orderPanel.Controls.Add(paymentPanel);
        orderPanel.Controls.Add(cartActions);
        orderPanel.Controls.Add(_directMessage);
        orderPanel.Controls.Add(customerPanel);
        orderPanel.Controls.Add(orderHeading);
        orderPanel.Controls.Add(totalPanel);

        layout.Controls.Add(orderPanel, 0, 0);
        layout.Controls.Add(productsPanel, 1, 0);
        page.Controls.Add(layout);

        _catalogSearch.TextChanged += (_, _) => RenderCatalog();
        _catalogCategory.SelectedIndexChanged += (_, _) => RenderCatalog();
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

    private static void StyleActionButton(Button button, bool secondary = false)
    {
        button.FlatStyle = FlatStyle.Flat;
        button.FlatAppearance.BorderSize = secondary ? 1 : 0;
        button.FlatAppearance.BorderColor = Color.FromArgb(216, 225, 219);
        button.BackColor = secondary ? Color.White : Color.FromArgb(31, 87, 64);
        button.ForeColor = secondary ? Color.FromArgb(55, 71, 62) : Color.White;
        button.Font = new Font("Segoe UI", 9, FontStyle.Bold);
        button.Cursor = Cursors.Hand;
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
            var selectedCategory = _catalogCategory.SelectedItem as string;
            _catalogCategory.Items.Clear();
            _catalogCategory.Items.Add("Semua kategori");
            _catalogCategory.Items.AddRange(_products
                .Select(product => product.Category)
                .Where(category => !string.IsNullOrWhiteSpace(category))
                .Distinct(StringComparer.CurrentCultureIgnoreCase)
                .OrderBy(category => category, StringComparer.CurrentCultureIgnoreCase)
                .Cast<object>()
                .ToArray());
            _catalogCategory.SelectedItem = selectedCategory is not null && _catalogCategory.Items.Contains(selectedCategory)
                ? selectedCategory
                : "Semua kategori";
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
            _directMessage.ForeColor = Color.FromArgb(71, 85, 75);
        }
        catch (Exception ex)
        {
            _directMessage.Text = ex.Message;
            _directMessage.ForeColor = Color.Firebrick;
        }
        finally
        {
            _loadingDirectOrder = false;
            _refreshCatalog.Enabled = true;
        }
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
        var category = _catalogCategory.SelectedItem as string;
        var filtered = _products.Where(product =>
                string.IsNullOrWhiteSpace(search)
                || product.Name.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Sku.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Category.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Color.Contains(search, StringComparison.CurrentCultureIgnoreCase)
                || product.Size.Contains(search, StringComparison.CurrentCultureIgnoreCase))
            .Where(product => string.IsNullOrWhiteSpace(category)
                || category == "Semua kategori"
                || string.Equals(product.Category, category, StringComparison.CurrentCultureIgnoreCase))
            .ToList();
        _catalog.SuspendLayout();
        _catalog.Controls.Clear();
        var cardWidth = Math.Max(168, Math.Min(228, (_catalog.ClientSize.Width - 34) / 3));
        foreach (var product in filtered)
        {
            var card = new Panel
            {
                Width = cardWidth,
                Height = 300,
                Margin = new Padding(5),
                Padding = new Padding(12),
                BackColor = Color.FromArgb(250, 251, 250),
                BorderStyle = BorderStyle.FixedSingle,
                Tag = product
            };
            var cardContents = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 8, Margin = Padding.Empty };
            cardContents.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            foreach (var rowHeight in new[] { 18, 70, 40, 22, 36, 24, 20, 40 })
                cardContents.RowStyles.Add(new RowStyle(SizeType.Absolute, rowHeight));
            var categoryLabel = new Label
            {
                Text = string.IsNullOrWhiteSpace(product.Category) ? "PRODUK" : product.Category.ToUpperInvariant(),
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 8, FontStyle.Bold),
                ForeColor = Color.FromArgb(104, 121, 112),
                AutoEllipsis = true
            };
            var productImage = new PictureBox
            {
                Image = GetProductThumbnail(product.Id, product.Category, product.ImageData, 190, 70),
                Dock = DockStyle.Fill,
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Color.FromArgb(245, 247, 245),
                Margin = new Padding(0, 0, 0, 6)
            };
            var nameLabel = new Label
            {
                Text = product.Name,
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 10, FontStyle.Bold),
                ForeColor = Color.FromArgb(37, 51, 45),
                AutoEllipsis = true
            };
            var variantLabel = new Label
            {
                Text = $"{product.Color} · {product.Size}   |   {product.Sku}",
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = Color.FromArgb(105, 117, 111),
                AutoEllipsis = true
            };
            var quantityPanel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0, 2, 0, 2) };
            quantityPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            quantityPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 72));
            quantityPanel.Controls.Add(new Label
            {
                Text = "Jumlah",
                Dock = DockStyle.Fill,
                TextAlign = ContentAlignment.MiddleLeft,
                ForeColor = Color.FromArgb(73, 88, 81)
            }, 0, 0);
            var quantitySelector = new NumericUpDown
            {
                Minimum = 1,
                Maximum = Math.Max(1, Math.Min(100, product.Stock)),
                Value = 1,
                Dock = DockStyle.Fill,
                Enabled = product.IsActive && product.Stock > 0,
                Margin = Padding.Empty
            };
            quantityPanel.Controls.Add(quantitySelector, 1, 0);
            var stockLabel = new Label
            {
                Text = !product.IsActive ? "Produk nonaktif" : product.Stock > 0 ? $"Stok tersedia: {product.Stock}" : "Stok habis",
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 8),
                ForeColor = product.IsActive && product.Stock > 0 ? Color.FromArgb(72, 113, 88) : Color.Firebrick
            };
            var priceLabel = new Label
            {
                Text = Money(product.Price),
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 11, FontStyle.Bold),
                ForeColor = Color.FromArgb(31, 87, 64)
            };
            var addButton = new Button
            {
                Text = product.Stock > 0 ? "+ Tambah" : "Stok habis",
                Dock = DockStyle.Fill,
                Enabled = product.IsActive && product.Stock > 0,
                FlatStyle = FlatStyle.Flat,
                BackColor = product.Stock > 0 ? Color.FromArgb(31, 87, 64) : Color.FromArgb(232, 235, 233),
                ForeColor = product.Stock > 0 ? Color.White : Color.FromArgb(120, 128, 123),
                Font = new Font("Segoe UI", 9, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Margin = new Padding(0)
            };
            addButton.FlatAppearance.BorderSize = 0;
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
                Text = _products.Count == 0 ? "Katalog belum memiliki produk." : "Tidak ada produk yang cocok dengan pencarian.",
                AutoSize = true,
                ForeColor = Color.FromArgb(105, 117, 111),
                Margin = new Padding(10, 14, 0, 0)
            });
        }
        _catalog.ResumeLayout();
    }

    private void AddProductToCart(ProductDto product, int quantity)
    {
        if (!product.IsActive || product.Stock < 1)
        {
            _directMessage.Text = "Produk tidak aktif atau stoknya habis.";
            _directMessage.ForeColor = Color.Firebrick;
            return;
        }
        var existingQuantity = _cartEntries.TryGetValue(product.Id, out var existing) ? existing.Quantity : 0;
        if (existingQuantity + quantity > product.Stock)
        {
            _directMessage.Text = $"Stok {product.Name} hanya {product.Stock}; jumlah di keranjang tidak boleh melebihi stok.";
            _directMessage.ForeColor = Color.Firebrick;
            return;
        }
        if (existing is null) _cartEntries.Add(product.Id, new CartEntry(product, quantity));
        else existing.Quantity += quantity;
        RefreshCart();
        _directMessage.Text = $"{product.Name} × {quantity} ditambahkan ke pesanan.";
        _directMessage.ForeColor = Color.FromArgb(35, 80, 67);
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
        _directMessage.ForeColor = Color.FromArgb(71, 85, 75);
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
        _directMessage.ForeColor = Color.FromArgb(35, 80, 67);
    }

    private async Task CompleteDirectOrderAsync()
    {
        if (_directCustomer.SelectedItem is not CustomerDto customer || _cartEntries.Count == 0) return;
        if (!long.TryParse(_directPaid.Text.Trim(), out var paid) || paid < 0)
        {
            _directMessage.Text = "Masukkan jumlah pembayaran dalam angka rupiah.";
            _directMessage.ForeColor = Color.Firebrick;
            return;
        }
        var method = _directPaymentMethod.SelectedItem?.ToString() ?? "Tunai";
        var total = GetDirectTotal();
        if (method == "Tunai" && paid < total)
        {
            _directMessage.Text = "Jumlah uang tunai belum mencukupi total.";
            _directMessage.ForeColor = Color.Firebrick;
            return;
        }
        if (method != "Tunai" && paid != total)
        {
            _directMessage.Text = "Pembayaran QRIS dan Debit harus sama dengan total.";
            _directMessage.ForeColor = Color.Firebrick;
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
            _directMessage.ForeColor = _directOrderLoaded ? Color.DarkGreen : Color.Firebrick;
        }
        catch (Exception ex)
        {
            _directMessage.Text = ex.Message;
            _directMessage.ForeColor = Color.Firebrick;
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
