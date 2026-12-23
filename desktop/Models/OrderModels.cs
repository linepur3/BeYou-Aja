using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace BeYou.Kasir;

internal sealed class DraftDto
{
    [JsonPropertyName("id_pesanan_sementara")] public string Id { get; set; } = "";
    [JsonPropertyName("id_kasir")] public string? CashierId { get; set; }
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("nama_pelanggan")] public string? CustomerName { get; set; }
    [JsonPropertyName("nama_spg")] public string SpgName { get; set; } = "";
    [JsonPropertyName("total_draft")] public long DraftTotal { get; set; }
    [JsonPropertyName("total_sekarang")] public long CurrentTotal { get; set; }
    [JsonPropertyName("jumlah_masalah_validasi")] public int ValidationIssues { get; set; }
}

internal sealed class DraftDetailDto
{
    [JsonPropertyName("id_pesanan_sementara")] public string Id { get; set; } = "";
    [JsonPropertyName("id_kasir")] public string? CashierId { get; set; }
    [JsonPropertyName("id_pelanggan")] public string? CustomerId { get; set; }
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("nama_pelanggan")] public string? CustomerName { get; set; }
    [JsonPropertyName("nama_spg")] public string SpgName { get; set; } = "";
    [JsonPropertyName("catatan")] public string? Note { get; set; }
    [JsonPropertyName("detail")] public List<DraftLineDto> Lines { get; set; } = [];
}

internal sealed class DraftLineDto
{
    [JsonPropertyName("id_detail_sementara")] public string Id { get; set; } = "";
    [JsonPropertyName("id_produk")] public string ProductId { get; set; } = "";
    [JsonPropertyName("sku")] public string Sku { get; set; } = "";
    [JsonPropertyName("nama_produk")] public string ProductName { get; set; } = "";
    [JsonPropertyName("kategori")] public string Category { get; set; } = "";
    [JsonPropertyName("gambar_url")] public string? ProductImageData { get; set; }
    [JsonPropertyName("warna")] public string Color { get; set; } = "";
    [JsonPropertyName("ukuran")] public string Size { get; set; } = "";
    [JsonPropertyName("qty")] public int Quantity { get; set; }
    [JsonPropertyName("harga_satuan_draft")] public long DraftPrice { get; set; }
    [JsonPropertyName("harga_jual")] public long CurrentPrice { get; set; }
    [JsonPropertyName("stok")] public int Stock { get; set; }
    [JsonPropertyName("is_aktif")] public bool IsActive { get; set; }
}

internal sealed class ValidationDto
{
    [JsonPropertyName("total_draft")] public long DraftTotal { get; set; }
    [JsonPropertyName("total_sekarang")] public long CurrentTotal { get; set; }
    [JsonPropertyName("harga_berubah")] public bool PriceChanged { get; set; }
    [JsonPropertyName("masalah")] public List<StockIssueDto> Issues { get; set; } = [];
    [JsonPropertyName("detail")] public List<ValidatedLineDto> Lines { get; set; } = [];
}

internal sealed class ValidatedLineDto
{
    [JsonPropertyName("id_produk")] public string ProductId { get; set; } = "";
    [JsonPropertyName("nama_produk")] public string ProductName { get; set; } = "";
    [JsonPropertyName("sku")] public string Sku { get; set; } = "";
    [JsonPropertyName("warna")] public string Color { get; set; } = "";
    [JsonPropertyName("ukuran")] public string Size { get; set; } = "";
    [JsonPropertyName("qty")] public int Quantity { get; set; }
    [JsonPropertyName("harga_satuan_draft")] public long DraftPrice { get; set; }
    [JsonPropertyName("harga_jual")] public long CurrentPrice { get; set; }
    [JsonPropertyName("stok")] public int Stock { get; set; }
    [JsonPropertyName("harga_berubah")] public bool PriceChanged { get; set; }
    [JsonPropertyName("stok_cukup")] public bool StockEnough { get; set; }
}

internal sealed class StockIssueDto
{
    [JsonPropertyName("nama_produk")] public string ProductName { get; set; } = "";
    [JsonPropertyName("stok_tersedia")] public int Stock { get; set; }
    [JsonPropertyName("qty_diminta")] public int Requested { get; set; }
    [JsonPropertyName("aktif")] public bool Active { get; set; }
}
