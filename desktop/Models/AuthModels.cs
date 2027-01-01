using System.Text.Json.Serialization;

namespace BeYou.Kasir;

internal sealed class LoginDto
{
    [JsonPropertyName("user")] public UserDto User { get; set; } = new();
    [JsonPropertyName("access_token")] public string AccessToken { get; set; } = "";
}

internal sealed class UserDto
{
    [JsonPropertyName("id_pengguna")] public string Id { get; set; } = "";
    [JsonPropertyName("username")] public string Username { get; set; } = "";
    [JsonPropertyName("email")] public string? Email { get; set; }
    [JsonPropertyName("nama_lengkap")] public string Name { get; set; } = "";
    [JsonPropertyName("role")] public string Role { get; set; } = "";
}


internal sealed class PasswordChangeDto
{
    [JsonPropertyName("user")] public UserDto User { get; set; } = new();
    [JsonPropertyName("access_token")] public string AccessToken { get; set; } = "";
}

internal sealed class PasswordResetRequestResult
{
    public string Message { get; set; } = "";
    public string? ResetUrl { get; set; }
    public string? ResetToken { get; set; }
    public string? DevOtp { get; set; }
}
