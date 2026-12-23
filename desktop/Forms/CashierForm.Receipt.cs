using System.Drawing;
using System.Drawing.Printing;
using System.Linq;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed partial class CashierForm : Form
{
    private void ShowReceipt()
        {
            if (_lastSale is null) return;
            using var dialog = new Form { Text = "Transaksi selesai", StartPosition = FormStartPosition.CenterParent, Size = new Size(430, 350), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, BackColor = Color.White };
            var content = new Panel { Dock = DockStyle.Fill, Padding = new Padding(24) };
            var receipt = new Label { Dock = DockStyle.Fill, Font = new Font("Consolas", 11), Text = $"BEYOU PRESTIGE APPAREL\r\n--------------------------------\r\nNo. transaksi : {_lastSale.Number}\r\nTanggal       : {_lastSale.Date}\r\nPelanggan     : {_receiptCustomer}\r\nMetode        : {_lastSale.PaymentMethod}\r\n--------------------------------\r\nTOTAL         : {Money(_lastSale.Total)}\r\nDIBAYAR       : {Money(_lastSale.Paid)}\r\nKEMBALIAN     : {Money(Math.Max(0, _lastSale.Paid - _lastSale.Total))}\r\n\r\nTerima kasih telah berbelanja." };
            var print = new Button { Text = "Cetak struk", Dock = DockStyle.Bottom, Height = 42, BackColor = Color.FromArgb(35, 80, 67), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
            print.Click += (_, _) => PrintReceipt(receipt.Text);
            content.Controls.Add(receipt); content.Controls.Add(print); dialog.Controls.Add(content); dialog.ShowDialog(this);
        }

        private void PrintReceipt(string text)
        {
            using var document = new PrintDocument();
            document.DocumentName = "Struk BeYou";
            document.PrintPage += (_, e) => { using var font = new Font("Consolas", 10); e.Graphics!.DrawString(text, font, Brushes.Black, e.MarginBounds.Left, e.MarginBounds.Top); };
            using var preview = new PrintPreviewDialog { Document = document, Width = 900, Height = 700 };
            preview.ShowDialog(this);
        }

        private static string Money(long value) => "Rp " + value.ToString("N0", System.Globalization.CultureInfo.GetCultureInfo("id-ID"));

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
