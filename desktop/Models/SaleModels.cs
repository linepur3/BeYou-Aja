using System.Text.Json.Serialization;

namespace BeYou.Kasir;

internal sealed class SaleDto
{
    [JsonPropertyName("id_penjualan")] public string Id { get; set; } = "";
    [JsonPropertyName("no_penjualan")] public string Number { get; set; } = "";
    [JsonPropertyName("tanggal_penjualan")] public string Date { get; set; } = "";
    [JsonPropertyName("metode_bayar")] public string PaymentMethod { get; set; } = "";
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("total_penjualan")] public long Total { get; set; }
    [JsonPropertyName("jumlah_bayar")] public long Paid { get; set; }
    [JsonPropertyName("nama_pelanggan")] public string CustomerName { get; set; } = "Pelanggan umum";
    [JsonPropertyName("nama_kasir")] public string CashierName { get; set; } = "-";
    [JsonPropertyName("detail")] public List<SaleDetailLineDto> Details { get; set; } = [];
}

internal sealed class SaleDetailLineDto
{
    [JsonPropertyName("id_produk")] public string ProductId { get; set; } = "";
    [JsonPropertyName("nama_produk")] public string ProductName { get; set; } = "Produk";
    [JsonPropertyName("sku")] public string Sku { get; set; } = "";
    [JsonPropertyName("qty")] public int Quantity { get; set; }
    [JsonPropertyName("harga_satuan")] public long UnitPrice { get; set; }
    [JsonPropertyName("subtotal")] public long Subtotal { get; set; }
}
