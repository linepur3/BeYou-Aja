using System.Net.Http.Headers;
using System.Net.Http;
using System.Text;
using System.Text.Json;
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
        BaseUrl = "http://localhost:3000/api/";
        _http.Timeout = TimeSpan.FromSeconds(15);
    }

    public async Task<UserDto> LoginAsync(string username, string password)
    {
        var data = await SendAsync("auth/login", HttpMethod.Post, new { username, password }, includeToken: false);
        var session = JsonSerializer.Deserialize<LoginDto>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons login tidak dapat dibaca.");
        if (session.User.Role != "KASIR") throw new InvalidOperationException("Aplikasi Desktop hanya dapat digunakan oleh akun KASIR.");
        Token = session.AccessToken;
        return session.User;
    }

    public async Task<T> GetAsync<T>(string route)
    {
        var data = await SendAsync(route, HttpMethod.Get, null);
        return JsonSerializer.Deserialize<T>(data.GetRawText(), _json)
            ?? throw new InvalidOperationException("Respons server tidak dapat dibaca.");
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

    private async Task<JsonElement> SendAsync(string route, HttpMethod method, object? body, bool includeToken = true, bool requireData = true)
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
