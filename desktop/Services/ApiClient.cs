using System.Net.Http.Headers;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace BeYou.Kasir;

internal sealed class ApiClient : IDisposable
{
    private readonly HttpClient _http = new();
    private readonly JsonSerializerOptions _json = new() { PropertyNameCaseInsensitive = true };
    public string BaseUrl { get; }
    public string? Token { get; private set; }

    public ApiClient()
    {
        var configuredBaseUrl = Environment.GetEnvironmentVariable("BEYOU_API_BASE_URL")?.Trim();
        BaseUrl = string.IsNullOrWhiteSpace(configuredBaseUrl)
            ? "http://localhost:3000/api/"
            : $"{configuredBaseUrl.TrimEnd('/')}/";
        if (!Uri.TryCreate(BaseUrl, UriKind.Absolute, out var baseUri)
            || (baseUri.Scheme != Uri.UriSchemeHttp && baseUri.Scheme != Uri.UriSchemeHttps))
        {
            throw new InvalidOperationException("BEYOU_API_BASE_URL harus berupa alamat HTTP/HTTPS yang valid.");
        }
        _http.Timeout = TimeSpan.FromSeconds(15);
    }

    public async Task<UserDto> LoginAsync(string username, string password)
    {
        var data = await SendAsync("auth/login", HttpMethod.Post, new { username, password, role = "KASIR" }, includeToken: false);
        var session = JsonSerializer.Deserialize<LoginDto>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons login tidak dapat dibaca.");
        Token = session.AccessToken;
        return session.User;
    }

    public async Task<T> GetAsync<T>(string route)
    {
        var data = await SendAsync(route, HttpMethod.Get, null);
        return JsonSerializer.Deserialize<T>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons server tidak dapat dibaca.");
    }

    public async Task<List<T>> GetAllPagesAsync<T>(string route, string? filters = null)
    {
        var result = new List<T>();
        for (var page = 1; ; page++)
        {
            var query = $"?page={page}&limit=100";
            if (!string.IsNullOrWhiteSpace(filters)) query += $"&{filters}";
            var data = await SendAsync(route + query, HttpMethod.Get, null, returnEnvelope: true);
            var response = JsonSerializer.Deserialize<ApiPageDto<T>>(data.GetRawText(), _json)
                ?? throw new InvalidOperationException("Respons pagination server tidak dapat dibaca.");
            if (response.Data is null || response.Meta?.TotalPages is not int totalPages || totalPages < 0)
            {
                throw new InvalidOperationException("Respons pagination server tidak memuat data atau metadata yang valid.");
            }
            result.AddRange(response.Data);
            if (page >= totalPages) return result;
        }
    }

    public async Task<T> PutAsync<T>(string route, object body)
    {
        var data = await SendAsync(route, HttpMethod.Put, body);
        return JsonSerializer.Deserialize<T>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons server tidak dapat dibaca.");
    }

    public async Task<T> PostAsync<T>(string route, object body)
    {
        var data = await SendAsync(route, HttpMethod.Post, body);
        return JsonSerializer.Deserialize<T>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons server tidak dapat dibaca.");
    }

    public async Task<UserDto> UpdateOwnEmailAsync(string email)
    {
        var data = await SendAsync("auth/email", HttpMethod.Patch, new { email });
        return JsonSerializer.Deserialize<UserDto>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Profil akun tidak dapat dibaca.");
    }

    public async Task<UserDto> ChangeOwnPasswordAsync(string currentPassword, string newPassword)
    {
        var data = await SendAsync("auth/password/change", HttpMethod.Patch, new
        {
            current_password = currentPassword,
            new_password = newPassword,
        });
        var result = JsonSerializer.Deserialize<PasswordChangeDto>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons perubahan kata sandi tidak dapat dibaca.");
        if (string.IsNullOrWhiteSpace(result.AccessToken))
            throw new InvalidOperationException("Token sesi baru tidak diterima dari server.");
        Token = result.AccessToken;
        return result.User;
    }

    public async Task<PasswordResetRequestResult> RequestPasswordResetAsync(string email)
    {
        var envelope = await SendAsync("auth/password/reset/request", HttpMethod.Post, new { email }, includeToken: false, requireData: false, returnEnvelope: true);
        var message = envelope.TryGetProperty("message", out var msgProp) && msgProp.ValueKind == JsonValueKind.String
            ? msgProp.GetString() ?? ""
            : "Jika email terdaftar, kode OTP 6 digit telah dikirim ke Gmail Anda.";
        string? resetUrl = null;
        string? devOtp = null;
        if (envelope.TryGetProperty("data", out var dataProp) && dataProp.ValueKind == JsonValueKind.Object)
        {
            if (dataProp.TryGetProperty("reset_url", out var urlProp) && urlProp.ValueKind == JsonValueKind.String)
                resetUrl = urlProp.GetString();
            if (dataProp.TryGetProperty("dev_otp", out var otpProp) && otpProp.ValueKind == JsonValueKind.String)
                devOtp = otpProp.GetString();
        }
        return new PasswordResetRequestResult
        {
            Message = message,
            ResetUrl = resetUrl,
            ResetToken = ExtractResetToken(resetUrl),
            DevOtp = devOtp,
        };
    }

    public async Task<string> ResetPasswordAsync(string token, string password)
    {
        var envelope = await SendAsync("auth/password/reset", HttpMethod.Post, new { token, password }, includeToken: false, requireData: false, returnEnvelope: true);
        return envelope.TryGetProperty("message", out var msgProp) && msgProp.ValueKind == JsonValueKind.String
            ? msgProp.GetString() ?? "Kata sandi berhasil diatur ulang. Silakan login dengan kata sandi baru."
            : "Kata sandi berhasil diatur ulang. Silakan login dengan kata sandi baru.";
    }

    public async Task<string> ResetPasswordWithOtpAsync(string email, string otp, string password)
    {
        var envelope = await SendAsync("auth/password/reset", HttpMethod.Post, new { email, otp, password }, includeToken: false, requireData: false, returnEnvelope: true);
        return envelope.TryGetProperty("message", out var msgProp) && msgProp.ValueKind == JsonValueKind.String
            ? msgProp.GetString() ?? "Kata sandi berhasil diatur ulang. Silakan login dengan kata sandi baru."
            : "Kata sandi berhasil diatur ulang. Silakan login dengan kata sandi baru.";
    }

    public static string? ExtractResetToken(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;
        var trimmed = input.Trim();
        var match = System.Text.RegularExpressions.Regex.Match(trimmed, @"[?&](?:reset_token|token)=([^&#]+)");
        if (match.Success)
        {
            return Uri.UnescapeDataString(match.Groups[1].Value).Trim();
        }
        return System.Text.RegularExpressions.Regex.IsMatch(trimmed, @"^[a-fA-F0-9]{64}$")
            ? trimmed.ToLowerInvariant()
            : null;
    }

    private async Task<JsonElement> SendAsync(string route, HttpMethod method, object? body, bool includeToken = true, bool requireData = true, bool returnEnvelope = false)
    {
        using var request = new HttpRequestMessage(method, new Uri(new Uri(BaseUrl), route));
        if (includeToken && !string.IsNullOrWhiteSpace(Token)) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", Token);
        if (body is not null) request.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        HttpResponseMessage response;
        try { response = await _http.SendAsync(request); }
        catch (TaskCanceledException) { throw new InvalidOperationException("API tidak merespons dalam 15 detik. Pastikan server aktif."); }
        catch (HttpRequestException) { throw new InvalidOperationException($"Tidak dapat terhubung ke API di {BaseUrl}. Pastikan server aktif."); }
        using (response)
        {
            var text = await response.Content.ReadAsStringAsync();
            using var document = JsonDocument.Parse(string.IsNullOrWhiteSpace(text) ? "{}" : text);
            if (!response.IsSuccessStatusCode)
            {
                var message = document.RootElement.TryGetProperty("error", out var error) && error.TryGetProperty("message", out var errorMessage)
                    ? errorMessage.GetString()
                    : $"Permintaan API gagal ({(int)response.StatusCode}).";
                if (response.StatusCode == System.Net.HttpStatusCode.Unauthorized) Token = null;
                throw new InvalidOperationException(message ?? "Permintaan API gagal.");
            }
            if (returnEnvelope) return document.RootElement.Clone();
            if (document.RootElement.TryGetProperty("data", out var data)) return data.Clone();
            if (!requireData) return document.RootElement.Clone();
            throw new InvalidOperationException("Data API tidak ditemukan.");
        }
    }

    public async Task LogoutAsync()
    {
        if (Token is null) return;
        try { await SendAsync("auth/logout", HttpMethod.Post, new { }, requireData: false); }
        catch { /* Token will be discarded by the client on close. */ }
        Token = null;
    }

    public void Dispose() => _http.Dispose();
}
