using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class LoginForm : Form
{
    private readonly ApiClient _api = new();
    private readonly TextBox _username = new() { PlaceholderText = "Username atau email", Width = 300 };
    private readonly TextBox _password = new() { PlaceholderText = "Kata sandi", UseSystemPasswordChar = true, Width = 300 };
    private readonly Button _togglePassword = new() { Text = "\uD83D\uDC41", Width = 66, Height = 30, AccessibleName = "Lihat password" };
    private readonly Label _message = new() { ForeColor = Color.Firebrick, AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Button _login = new() { Text = "Masuk ke aplikasi kasir", Width = 300, Height = 42 };

    public LoginForm()
    {
        Text = "BeYou | Kasir"; StartPosition = FormStartPosition.CenterScreen; MinimumSize = new Size(420, 480); Size = new Size(520, 560); BackColor = Color.FromArgb(246, 247, 242);
        var cardContainer = new Panel { Dock = DockStyle.Fill, Padding = new Padding(24) };
        var card = new Panel { Size = new Size(430, 430), Padding = new Padding(28), BackColor = Color.White };
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 7, BackColor = Color.White };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100)); layout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 72));
        foreach (var height in new[] { 58, 28, 44, 28, 44, 50, 76 }) layout.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
        var title = new Label { Text = "BEYOU  /  KASIR", Font = new Font("Segoe UI", 19, FontStyle.Bold), ForeColor = Color.FromArgb(35, 80, 67), TextAlign = ContentAlignment.MiddleLeft, Dock = DockStyle.Fill };
        var usernameLabel = new Label { Text = "Username atau email", AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        var passwordLabel = new Label { Text = "Kata sandi", AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        _username.Dock = DockStyle.Fill; _username.Margin = new Padding(0, 2, 0, 4);
        _password.Dock = DockStyle.Fill; _password.Margin = new Padding(0, 2, 0, 4);
        _togglePassword.Dock = DockStyle.Fill; _togglePassword.Margin = new Padding(5, 2, 0, 4);
        _togglePassword.Click += (_, _) =>
        {
            _password.UseSystemPasswordChar = !_password.UseSystemPasswordChar;
            _togglePassword.AccessibleName = _password.UseSystemPasswordChar ? "Lihat password" : "Sembunyikan password";
        };
        _login.Dock = DockStyle.Fill; _login.Margin = new Padding(0, 4, 0, 6); _login.BackColor = Color.FromArgb(35, 80, 67); _login.ForeColor = Color.White; _login.FlatStyle = FlatStyle.Flat;
        layout.Controls.Add(title, 0, 0); layout.SetColumnSpan(title, 2); layout.Controls.Add(usernameLabel, 0, 1); layout.SetColumnSpan(usernameLabel, 2); layout.Controls.Add(_username, 0, 2); layout.SetColumnSpan(_username, 2); layout.Controls.Add(passwordLabel, 0, 3); layout.SetColumnSpan(passwordLabel, 2); layout.Controls.Add(_password, 0, 4); layout.Controls.Add(_togglePassword, 1, 4); layout.Controls.Add(_login, 0, 5); layout.SetColumnSpan(_login, 2); layout.Controls.Add(_message, 0, 6); layout.SetColumnSpan(_message, 2);
        _login.Click += async (_, _) => await DoLoginAsync(); _password.KeyDown += async (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; await DoLoginAsync(); } };
        card.Controls.Add(layout);
        cardContainer.Controls.Add(card);
        Controls.Add(cardContainer);
        void CenterCard()
        {
            card.Width = Math.Min(430, Math.Max(300, cardContainer.ClientSize.Width - 48));
            card.Height = Math.Min(430, Math.Max(380, cardContainer.ClientSize.Height - 48));
            card.Location = new Point(
                Math.Max(24, (cardContainer.ClientSize.Width - card.Width) / 2),
                Math.Max(24, (cardContainer.ClientSize.Height - card.Height) / 2));
        }
        CenterCard();
        cardContainer.ClientSizeChanged += (_, _) => CenterCard();
        Resize += (_, _) => CenterCard();
        Shown += (_, _) => CenterCard();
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

}
