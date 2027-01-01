using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class AccountSettingsForm : Form
{
    private readonly ApiClient _api;
    private readonly UserDto _user;
    private readonly TextBox _email = new() { Font = new Font("Segoe UI", 10f) };
    private readonly TextBox _currentPassword = new() { Font = new Font("Segoe UI", 10f) };
    private readonly TextBox _newPassword = new() { Font = new Font("Segoe UI", 10f) };
    private readonly TextBox _confirmPassword = new() { Font = new Font("Segoe UI", 10f) };
    private readonly Label _message = new() { Dock = DockStyle.Fill, ForeColor = UiTheme.Danger, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Button _saveEmail = new() { Text = "Simpan email", AutoSize = true, MinimumSize = new Size(140, 38), Padding = new Padding(14, 0, 14, 0) };
    private readonly Button _savePassword = new() { Text = "Ubah kata sandi", AutoSize = true, MinimumSize = new Size(165, 38), Padding = new Padding(14, 0, 14, 0) };

    public AccountSettingsForm(ApiClient api, UserDto user)
    {
        _api = api;
        _user = user;
        Text = "BeYou | Pengaturan Akun";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ClientSize = new Size(570, 710);
        BackColor = UiTheme.PageBack;
        Font = new Font("Segoe UI", 9.5f);

        var outerPad = new Panel { Dock = DockStyle.Fill, Padding = new Padding(24), BackColor = UiTheme.PageBack };
        var card = new Panel { Dock = DockStyle.Fill, Padding = new Padding(32, 28, 32, 26), BackColor = UiTheme.Surface };
        UiTheme.AddCardBorder(card);

        var grid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 17, BackColor = UiTheme.Surface };
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));

        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 0: Title
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // 1: Subtitle
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 14));  // 2: Spacer
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // 3: Section email
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // 4: Email label
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 5: Email box
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 42));  // 6: Email hint
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 50));  // 7: Save email btn
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 16));  // 8: Spacer
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // 9: Section password
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // 10: Current pass label
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 11: Current pass box
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));  // 12: New pass label
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 13: New pass box
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));  // 14: Confirm pass label
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 15: Confirm pass box
        grid.RowStyles.Add(new RowStyle(SizeType.Percent, 100));  // 16: Save pass + status

        var title = new Label
        {
            Text = "Pengaturan Akun",
            Font = new Font("Segoe UI", 18f, FontStyle.Bold),
            ForeColor = UiTheme.Brand,
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleLeft,
        };
        var subtitle = new Label
        {
            Text = $"{user.Name}  ·  {user.Username}",
            Dock = DockStyle.Fill,
            ForeColor = UiTheme.TextMuted,
            TextAlign = ContentAlignment.TopLeft,
        };

        grid.Controls.Add(title, 0, 0);
        grid.Controls.Add(subtitle, 0, 1);
        grid.Controls.Add(CreateSection("EMAIL PEMULIHAN"), 0, 3);
        grid.Controls.Add(CreateFieldLabel("Email akun"), 0, 4);

        _email.Text = user.Email ?? "";
        _email.PlaceholderText = "nama@email.com";
        var emailBox = UiTheme.CreateTextInputBox(_email, 38);
        emailBox.Dock = DockStyle.Fill;
        grid.Controls.Add(emailBox, 0, 5);

        var emailHint = new Label
        {
            Text = "Email ini digunakan untuk menerima kode OTP atau tautan reset kata sandi.",
            Dock = DockStyle.Fill,
            ForeColor = UiTheme.TextMuted,
            Font = new Font("Segoe UI", 8.5f),
            TextAlign = ContentAlignment.MiddleLeft,
        };
        grid.Controls.Add(emailHint, 0, 6);

        UiTheme.StyleSecondaryButton(_saveEmail);
        _saveEmail.Anchor = AnchorStyles.Left;
        _saveEmail.Click += async (_, _) => await SaveEmailAsync();
        grid.Controls.Add(_saveEmail, 0, 7);

        grid.Controls.Add(CreateSection("UBAH KATA SANDI"), 0, 9);
        grid.Controls.Add(CreateFieldLabel("Kata sandi saat ini"), 0, 10);
        var currentBox = UiTheme.CreatePasswordInputBox(_currentPassword, "password saat ini", 38);
        currentBox.Dock = DockStyle.Fill;
        grid.Controls.Add(currentBox, 0, 11);

        grid.Controls.Add(CreateFieldLabel("Kata sandi baru (8–128 karakter)"), 0, 12);
        var newBox = UiTheme.CreatePasswordInputBox(_newPassword, "password baru", 38);
        newBox.Dock = DockStyle.Fill;
        grid.Controls.Add(newBox, 0, 13);

        grid.Controls.Add(CreateFieldLabel("Konfirmasi kata sandi baru"), 0, 14);
        var confirmBox = UiTheme.CreatePasswordInputBox(_confirmPassword, "konfirmasi password", 38);
        confirmBox.Dock = DockStyle.Fill;
        grid.Controls.Add(confirmBox, 0, 15);

        var bottomRow = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, BackColor = UiTheme.Surface, Padding = new Padding(0, 12, 0, 0) };
        bottomRow.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        bottomRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        bottomRow.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        UiTheme.StylePrimaryButton(_savePassword);
        _savePassword.Anchor = AnchorStyles.Left;
        _savePassword.Margin = new Padding(0, 0, 14, 0);
        _savePassword.Click += async (_, _) => await SavePasswordAsync();
        bottomRow.Controls.Add(_savePassword, 0, 0);
        bottomRow.Controls.Add(_message, 1, 0);
        grid.Controls.Add(bottomRow, 0, 16);

        card.Controls.Add(grid);
        outerPad.Controls.Add(card);
        Controls.Add(outerPad);
    }

    private static Label CreateSection(string text) => new()
    {
        Text = text,
        Font = new Font("Segoe UI", 9f, FontStyle.Bold),
        ForeColor = UiTheme.Brand,
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.BottomLeft,
    };

    private static Label CreateFieldLabel(string text) => new()
    {
        Text = text,
        Dock = DockStyle.Fill,
        ForeColor = UiTheme.Label,
        Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
        TextAlign = ContentAlignment.BottomLeft,
        Margin = new Padding(0, 0, 0, 4),
    };

    private async Task SaveEmailAsync()
    {
        _saveEmail.Enabled = false;
        _message.ForeColor = Color.DimGray;
        _message.Text = "Menyimpan email…";
        try
        {
            var updated = await _api.UpdateOwnEmailAsync(_email.Text.Trim());
            _user.Email = updated.Email;
            _message.ForeColor = UiTheme.Brand;
            _message.Text = "Email pemulihan berhasil disimpan.";
        }
        catch (Exception ex)
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = ex.Message;
        }
        finally { _saveEmail.Enabled = true; }
    }

    private async Task SavePasswordAsync()
    {
        if (_newPassword.Text.Length < 8 || _newPassword.Text.Length > 128)
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = "Kata sandi baru harus 8–128 karakter.";
            return;
        }
        if (_newPassword.Text != _confirmPassword.Text)
        {
            _message.ForeColor = UiTheme.Danger;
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
            _message.ForeColor = UiTheme.Brand;
            _message.Text = "Kata sandi berhasil diganti.";
        }
        catch (Exception ex)
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = ex.Message;
        }
        finally { _savePassword.Enabled = true; }
    }
}
