using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class LoginForm : Form
{
    private readonly ApiClient _api = new();
    private readonly TextBox _username = new() { PlaceholderText = "Username atau email", Width = 300 };
    private readonly TextBox _password = new() { PlaceholderText = "Kata sandi", UseSystemPasswordChar = true, Width = 300 };
    private readonly Label _message = new() { ForeColor = Color.Firebrick, AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Button _login = new() { Text = "Masuk ke aplikasi kasir", Width = 300, Height = 42 };

    public LoginForm()
    {
        Text = "BeYou | Kasir"; StartPosition = FormStartPosition.CenterScreen; MinimumSize = new Size(450, 500); Size = new Size(500, 540); BackColor = Color.FromArgb(246, 247, 242);
        var card = new Panel { Size = new Size(430, 430), Padding = new Padding(28), BackColor = Color.White, Anchor = AnchorStyles.None };
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 8, BackColor = Color.White };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        foreach (var height in new[] { 58, 28, 44, 28, 44, 50, 48, 76 }) layout.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
        var title = new Label { Text = "BEYOU  /  KASIR", Font = new Font("Segoe UI", 19, FontStyle.Bold), ForeColor = Color.FromArgb(35, 80, 67), TextAlign = ContentAlignment.MiddleLeft, Dock = DockStyle.Fill };
        var usernameLabel = new Label { Text = "Username atau email", AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        var passwordLabel = new Label { Text = "Kata sandi", AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        var forgot = new LinkLabel { Text = "Lupa kata sandi? Reset melalui email", AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, Padding = new Padding(0, 4, 0, 4) };
        forgot.LinkClicked += async (_, _) => await RequestPasswordResetAsync();
        foreach (var input in new[] { _username, _password }) { input.Dock = DockStyle.Fill; input.Margin = new Padding(0, 2, 0, 4); }
        _login.Dock = DockStyle.Fill; _login.Margin = new Padding(0, 4, 0, 6); _login.BackColor = Color.FromArgb(35, 80, 67); _login.ForeColor = Color.White; _login.FlatStyle = FlatStyle.Flat;
        layout.Controls.Add(title, 0, 0); layout.Controls.Add(usernameLabel, 0, 1); layout.Controls.Add(_username, 0, 2); layout.Controls.Add(passwordLabel, 0, 3); layout.Controls.Add(_password, 0, 4); layout.Controls.Add(_login, 0, 5); layout.Controls.Add(forgot, 0, 6); layout.Controls.Add(_message, 0, 7);
        _login.Click += async (_, _) => await DoLoginAsync(); _password.KeyDown += async (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; await DoLoginAsync(); } };
        card.Controls.Add(layout); Controls.Add(card);
        void CenterCard() => card.Location = new Point(Math.Max(0, (ClientSize.Width - card.Width) / 2), Math.Max(0, (ClientSize.Height - card.Height) / 2));
        CenterCard(); Resize += (_, _) => CenterCard();
    }

    private async Task DoLoginAsync()
    {
        _login.Enabled = false; _login.Text = "Menghubungkan…"; _message.Text = "Menghubungkan ke server…"; _message.ForeColor = Color.DimGray;
        try
        {
            var user = await _api.LoginAsync(_username.Text.Trim(), _password.Text);
            var main = new CashierForm(_api, user);
            main.FormClosed += (_, _) => Close();
            Hide(); main.Show();
        }
        catch (Exception ex) { _message.Text = ex.Message; _message.ForeColor = Color.Firebrick; _login.Text = "Masuk ke aplikasi kasir"; _login.Enabled = true; }
    }

    private async Task RequestPasswordResetAsync()
    {
        using var dialog = new Form { Text = "Reset kata sandi", StartPosition = FormStartPosition.CenterParent, FormBorderStyle = FormBorderStyle.FixedDialog, MinimizeBox = false, MaximizeBox = false, ClientSize = new Size(390, 150), BackColor = Color.White };
        var label = new Label { Text = "Masukkan email akun untuk menerima tautan reset.", AutoSize = false, Dock = DockStyle.Top, Height = 42, Padding = new Padding(16, 12, 16, 0) };
        var email = new TextBox { Dock = DockStyle.Top, PlaceholderText = "nama@email.com", Margin = new Padding(16), Left = 16, Top = 50, Width = 350 };
        var submit = new Button { Text = "Kirim tautan", DialogResult = DialogResult.OK, Left = 260, Top = 94, Width = 110, Height = 34 };
        dialog.Controls.Add(submit); dialog.Controls.Add(email); dialog.Controls.Add(label); dialog.AcceptButton = submit;
        if (dialog.ShowDialog(this) != DialogResult.OK || string.IsNullOrWhiteSpace(email.Text)) return;
        try
        {
            await _api.RequestPasswordResetAsync(email.Text.Trim());
            _message.ForeColor = Color.FromArgb(35, 110, 76);
            _message.Text = "Jika email terdaftar, cek Inbox dan Spam. Tautan reset akan membuka Web.";
        }
        catch (Exception ex) { _message.ForeColor = Color.Firebrick; _message.Text = ex.Message; }
    }
}
