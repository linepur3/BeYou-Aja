using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Printing;
using System.Globalization;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm : Form
{
    private readonly List<ReceiptLine> _receiptLines = [];

    private void ShowReceipt()
    {
        if (_lastSale is null) return;
        var text = BuildReceiptText();
        using var dialog = new Form
        {
            Text = "Transaksi selesai",
            StartPosition = FormStartPosition.CenterParent,
            Size = new Size(540, 680),
            MinimumSize = new Size(480, 520),
            FormBorderStyle = FormBorderStyle.Sizable,
            MaximizeBox = false,
            MinimizeBox = false,
            BackColor = Color.White
        };
        var content = new Panel { Dock = DockStyle.Fill, Padding = new Padding(24) };
        var receipt = new TextBox
        {
            Dock = DockStyle.Fill,
            Multiline = true,
            ReadOnly = true,
            WordWrap = false,
            ScrollBars = ScrollBars.Vertical,
            BorderStyle = BorderStyle.None,
            BackColor = Color.White,
            Font = new Font("Consolas", 10),
            Text = text
        };
        var print = new Button
        {
            Text = "Cetak struk",
            Dock = DockStyle.Bottom,
            Height = 42,
            BackColor = Color.FromArgb(35, 80, 67),
            ForeColor = Color.White,
            FlatStyle = FlatStyle.Flat
        };
        print.FlatAppearance.BorderSize = 0;
        print.Click += (_, _) => PrintReceipt(text);
        content.Controls.Add(receipt);
        content.Controls.Add(print);
        dialog.Controls.Add(content);
        dialog.ShowDialog(this);
    }

    private string BuildReceiptText()
    {
        const int width = 42;
        var lines = new List<string>
        {
            CenterReceiptText("BEYOU PRESTIGE APPAREL", width),
            CenterReceiptText("STRUK PEMBELIAN", width),
            new('-', width)
        };
        lines.AddRange(WrapReceiptText($"No. transaksi : {_lastSale!.Number}", width));
        lines.AddRange(WrapReceiptText($"Tanggal       : {FormatReceiptDate(_lastSale.Date)}", width));
        lines.AddRange(WrapReceiptText($"Kasir         : {_user.Name}", width));
        lines.AddRange(WrapReceiptText($"Pelanggan     : {_receiptCustomer}", width));
        lines.AddRange(WrapReceiptText($"Metode bayar  : {_lastSale.PaymentMethod}", width));
        lines.Add(new string('-', width));

        foreach (var item in _receiptLines)
        {
            var name = string.IsNullOrWhiteSpace(item.Variant)
                ? item.Name
                : $"{item.Name} · {item.Variant}";
            lines.AddRange(WrapReceiptText(name, width));
            if (!string.IsNullOrWhiteSpace(item.Sku))
                lines.AddRange(WrapReceiptText($"SKU: {item.Sku}", width));

            var subtotal = checked(item.UnitPrice * item.Quantity);
            var amount = Money(subtotal);
            var quantityAndPrice = $"{item.Quantity} x {Money(item.UnitPrice)}";
            lines.Add(quantityAndPrice.PadRight(Math.Max(quantityAndPrice.Length, width - amount.Length)) + amount);
        }

        lines.Add(new string('-', width));
        lines.Add(FormatReceiptTotal("TOTAL", Money(_lastSale.Total), width));
        lines.Add(FormatReceiptTotal("DIBAYAR", Money(_lastSale.Paid), width));
        lines.Add(FormatReceiptTotal("KEMBALIAN", Money(Math.Max(0, _lastSale.Paid - _lastSale.Total)), width));
        lines.Add("");
        lines.Add(CenterReceiptText("Terima kasih telah berbelanja.", width));
        return string.Join(Environment.NewLine, lines);
    }

    private static string CenterReceiptText(string text, int width) =>
        text.Length >= width ? text : text.PadLeft((width + text.Length) / 2).PadRight(width);

    private static string FormatReceiptTotal(string label, string amount, int width) =>
        label.PadRight(Math.Max(label.Length, width - amount.Length)) + amount;

    private static IEnumerable<string> WrapReceiptText(string text, int width)
    {
        var remaining = text;
        while (remaining.Length > width)
        {
            var splitAt = remaining.LastIndexOf(' ', width);
            if (splitAt <= 0) splitAt = width;
            yield return remaining[..splitAt];
            remaining = remaining[splitAt..].TrimStart();
        }
        if (remaining.Length > 0) yield return remaining;
    }

    private static string FormatReceiptDate(string value)
    {
        var culture = CultureInfo.GetCultureInfo("id-ID");
        return DateTime.TryParse(value, culture, DateTimeStyles.AssumeLocal, out var date)
            ? date.ToString("dd MMM yyyy, HH:mm", culture)
            : value;
    }

    private void PrintReceipt(string text)
    {
        using var document = new PrintDocument();
        document.DocumentName = "Struk BeYou";
        var lines = text.Split(new[] { "\r\n", "\n" }, StringSplitOptions.None);
        var lineIndex = 0;
        document.PrintPage += (_, e) =>
        {
            using var font = new Font("Consolas", 10);
            var graphics = e.Graphics!;
            var lineHeight = font.GetHeight(graphics);
            var y = (float)e.MarginBounds.Top;
            while (lineIndex < lines.Length && y + lineHeight <= e.MarginBounds.Bottom)
            {
                graphics.DrawString(lines[lineIndex++], font, Brushes.Black, e.MarginBounds.Left, y);
                y += lineHeight;
            }
            e.HasMorePages = lineIndex < lines.Length;
        };
        using var preview = new PrintPreviewDialog { Document = document, Width = 900, Height = 700 };
        preview.ShowDialog(this);
    }

    private static string Money(long value) => "Rp " + value.ToString("N0", CultureInfo.GetCultureInfo("id-ID"));

    private sealed record ReceiptLine(string Name, string Sku, string Variant, int Quantity, long UnitPrice);

    private sealed class LineRow
    {
        public Image ProductImage { get; }
        public string ProductName { get; }
        public string Sku { get; }
        public int Quantity { get; }
        public long DraftPrice { get; }
        public long CurrentPrice { get; }
        public int Stock { get; }
        public bool IsActive { get; }
        public string DraftPriceText => Money(DraftPrice);
        public string CurrentPriceText => Money(CurrentPrice);
        public string StockStatus => !IsActive ? "Nonaktif" : Stock >= Quantity ? Stock.ToString() : $"Kurang {Quantity - Stock}";
        public LineRow(DraftLineDto line, Image productImage) { ProductImage = productImage; ProductName = $"{line.ProductName} · {line.Color}/{line.Size}"; Sku = line.Sku; Quantity = line.Quantity; DraftPrice = line.DraftPrice; CurrentPrice = line.CurrentPrice; Stock = line.Stock; IsActive = line.IsActive; }
    }
}
