using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace BeYou.Kasir;

internal sealed class ProductDto
{
    [JsonPropertyName("id_produk")] public string Id { get; set; } = "";
    [JsonPropertyName("sku")] public string Sku { get; set; } = "";
    [JsonPropertyName("nama_produk")] public string Name { get; set; } = "";
    [JsonPropertyName("kategori")] public string Category { get; set; } = "";
    [JsonPropertyName("warna")] public string Color { get; set; } = "";
    [JsonPropertyName("ukuran")] public string Size { get; set; } = "";
    [JsonPropertyName("gambar_url")] public string? ImageData { get; set; }
    [JsonPropertyName("harga_jual")] public long Price { get; set; }
    [JsonPropertyName("stok")] public int Stock { get; set; }
    [JsonPropertyName("is_aktif")] public bool IsActive { get; set; }
}

internal sealed class CustomerDto
{
    [JsonPropertyName("id_pelanggan")] public string Id { get; set; } = "";
    [JsonPropertyName("nama_pelanggan")] public string Name { get; set; } = "";
    [JsonPropertyName("no_telepon")] public string? Phone { get; set; }
    [JsonPropertyName("alamat")] public string? Address { get; set; }
}

internal sealed class ApiPageDto<T>
{
    [JsonPropertyName("data")] public List<T>? Data { get; set; }
    [JsonPropertyName("meta")] public ApiPageMetaDto? Meta { get; set; }
}

internal sealed class ApiPageMetaDto
{
    [JsonPropertyName("total_pages")] public int? TotalPages { get; set; }
}
