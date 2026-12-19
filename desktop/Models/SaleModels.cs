using System.Text.Json.Serialization;

namespace BeYou.Kasir;

internal sealed class SaleDto
{
    [JsonPropertyName("no_penjualan")] public string Number { get; set; } = "";
    [JsonPropertyName("tanggal_penjualan")] public string Date { get; set; } = "";
    [JsonPropertyName("metode_bayar")] public string PaymentMethod { get; set; } = "";
    [JsonPropertyName("total_penjualan")] public long Total { get; set; }
    [JsonPropertyName("jumlah_bayar")] public long Paid { get; set; }
}
