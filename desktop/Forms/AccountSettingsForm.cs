using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class AccountSettingsForm : Form
{
    private readonly ApiClient _api;
    private readonly UserDto _user;
    private readonly TextBox _email = new() { Width = 420 };
    private readonly TextBox _currentPassword = new() { Width = 380, UseSystemPasswordChar = true };
    private readonly TextBox _newPassword = new() { Width = 380, UseSystemPasswordChar = true };
    private readonly TextBox _confirmPassword = new() { Width = 380, UseSystemPasswordChar = true };
    private readonly Button _toggleCurrentPassword = new() { Text = "\uD83D\uDC41", Width = 38, Height = 26, AccessibleName = "Lihat password saat ini" };
    private readonly Button _toggleNewPassword = new() { Text = "\uD83D\uDC41", Width = 38, Height = 26, AccessibleName = "Lihat password baru" };
    private readonly Button _toggleConfirmPassword = new() { Text = "\uD83D\uDC41", Width = 38, Height = 26, AccessibleName = "Lihat konfirmasi password" };
    private readonly Label _message = new() { AutoSize = false, Width = 275, Height = 42, ForeColor = Color.Firebrick };
    private readonly Button _saveEmail = new() { Text = "Simpan email", Width = 140, Height = 36 };
    private readonly Button _savePassword = new() { Text = "Ubah kata sandi", Width = 160, Height = 36 };

    public AccountSettingsForm(ApiClient api, UserDto user)
    {
        _api = api;
        _user = user;
        Text = "BeYou | Pengaturan Akun";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ClientSize = new Size(510, 570);
        BackColor = Color.FromArgb(246, 247, 242);

        var title = new Label { Text = "Pengaturan Akun", Font = new Font("Segoe UI", 18, FontStyle.Bold), ForeColor = Color.FromArgb(35, 80, 67), AutoSize = true, Location = new Point(28, 22) };
        var subtitle = new Label { Text = $"{user.Name}  ·  {user.Username}", AutoSize = true, ForeColor = Color.DimGray, Location = new Point(30, 58) };
        Controls.Add(title);
        Controls.Add(subtitle);

        AddSection("EMAIL PEMULIHAN", 100);
        AddFieldLabel("Email akun", 140);
        _email.Location = new Point(30, 164);
        _email.Text = user.Email ?? "";
        _email.PlaceholderText = "nama@email.com";
        Controls.Add(_email);
        var emailHint = new Label { Text = "Email ini digunakan untuk menerima tautan verifikasi reset kata sandi.", Location = new Point(30, 198), Size = new Size(450, 40), ForeColor = Color.DimGray };
        Controls.Add(emailHint);
        _saveEmail.Location = new Point(30, 242);
        _saveEmail.Click += async (_, _) => await SaveEmailAsync();
        Controls.Add(_saveEmail);

        AddSection("UBAH KATA SANDI", 300);
        AddFieldLabel("Kata sandi saat ini", 342);
        _currentPassword.Location = new Point(30, 366);
        _toggleCurrentPassword.Location = new Point(414, 365);
        ConfigurePasswordVisibility(_currentPassword, _toggleCurrentPassword, "password saat ini");
        Controls.Add(_currentPassword);
        Controls.Add(_toggleCurrentPassword);
        AddFieldLabel("Kata sandi baru (8–128 karakter)", 402);
        _newPassword.Location = new Point(30, 426);
        _toggleNewPassword.Location = new Point(414, 425);
        ConfigurePasswordVisibility(_newPassword, _toggleNewPassword, "password baru");
        Controls.Add(_newPassword);
        Controls.Add(_toggleNewPassword);
        AddFieldLabel("Konfirmasi kata sandi baru", 462);
        _confirmPassword.Location = new Point(30, 486);
        _toggleConfirmPassword.Location = new Point(414, 485);
        ConfigurePasswordVisibility(_confirmPassword, _toggleConfirmPassword, "konfirmasi password");
        Controls.Add(_confirmPassword);
        Controls.Add(_toggleConfirmPassword);

        _savePassword.Location = new Point(30, 526);
        _savePassword.Click += async (_, _) => await SavePasswordAsync();
        Controls.Add(_savePassword);
        _message.Location = new Point(205, 522);
        Controls.Add(_message);
    }

    private void AddSection(string text, int top)
    {
        Controls.Add(new Label { Text = text, Font = new Font("Segoe UI", 9, FontStyle.Bold), ForeColor = Color.FromArgb(35, 80, 67), AutoSize = true, Location = new Point(30, top) });
    }

    private void AddFieldLabel(string text, int top)
    {
        Controls.Add(new Label { Text = text, AutoSize = true, ForeColor = Color.FromArgb(55, 65, 60), Location = new Point(30, top) });
    }

    private static void ConfigurePasswordVisibility(TextBox textBox, Button button, string fieldName)
    {
        button.Click += (_, _) =>
        {
            textBox.UseSystemPasswordChar = !textBox.UseSystemPasswordChar;
            button.AccessibleName = textBox.UseSystemPasswordChar
                ? $"Lihat {fieldName}"
                : $"Sembunyikan {fieldName}";
        };
    }

    private async Task SaveEmailAsync()
    {
        _saveEmail.Enabled = false;
        _message.ForeColor = Color.DimGray;
        _message.Text = "Menyimpan email…";
        try
        {
            var updated = await _api.UpdateOwnEmailAsync(_email.Text.Trim());
            _user.Email = updated.Email;
            _message.ForeColor = Color.DarkGreen;
            _message.Text = "Email pemulihan berhasil disimpan.";
        }
        catch (Exception ex)
        {
            _message.ForeColor = Color.Firebrick;
            _message.Text = ex.Message;
        }
        finally { _saveEmail.Enabled = true; }
    }

    private async Task SavePasswordAsync()
    {
        if (_newPassword.Text.Length < 8 || _newPassword.Text.Length > 128)
        {
            _message.ForeColor = Color.Firebrick;
            _message.Text = "Kata sandi baru harus 8–128 karakter.";
            return;
        }
        if (_newPassword.Text != _confirmPassword.Text)
        {
            _message.ForeColor = Color.Firebrick;
            _message.Text = "Konfirmasi kata sandi tidak sama.";
            return;
        }

        _savePassword.Enabled = false;
        _message.ForeColor = Color.DimGray;
        _message.Text = "Memperbarui kata sandi…";
        try
        {
            await _api.ChangeOwnPasswordAsync(_currentPassword.Text, _newPassword.Text);
            _currentPassword.Clear();
            _newPassword.Clear();
            _confirmPassword.Clear();
            _message.ForeColor = Color.DarkGreen;
            _message.Text = "Kata sandi berhasil diganti.";
        }
        catch (Exception ex)
        {
            _message.ForeColor = Color.Firebrick;
            _message.Text = ex.Message;
        }
        finally { _savePassword.Enabled = true; }
    }
}
