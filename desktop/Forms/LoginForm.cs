using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class LoginForm : Form
{
    private readonly ApiClient _api = new();
    private readonly TextBox _username = new()
    {
        PlaceholderText = "Username atau email",
        Font = new Font("Segoe UI", 10.5f),
    };
    private readonly TextBox _password = new()
    {
        PlaceholderText = "Kata sandi",
        Font = new Font("Segoe UI", 10.5f),
    };
    private readonly LinkLabel _forgotPassword = new()
    {
        Text = "Lupa kata sandi?",
        AutoSize = true,
        Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
        LinkColor = UiTheme.Brand,
        ActiveLinkColor = UiTheme.BrandHover,
        VisitedLinkColor = UiTheme.Brand,
        LinkBehavior = LinkBehavior.HoverUnderline,
        Cursor = Cursors.Hand,
        Anchor = AnchorStyles.Right,
        Margin = new Padding(0, 4, 0, 0),
    };
    private readonly Label _message = new()
    {
        ForeColor = UiTheme.Danger,
        Font = new Font("Segoe UI", 9f),
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleLeft,
        Margin = new Padding(0, 6, 0, 0),
    };
    private readonly Button _login = new()
    {
        Text = "Masuk",
        Dock = DockStyle.Fill,
        Margin = new Padding(0, 4, 0, 0),
    };

    public LoginForm()
    {
        Text = "BeYou | Kasir";
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        ClientSize = new Size(496, 520);
        BackColor = UiTheme.PageBack;
        Font = new Font("Segoe UI", 9.5f);

        UiTheme.StylePrimaryButton(_login, 10.5f);

        var cardContainer = new Panel { Dock = DockStyle.Fill, BackColor = UiTheme.PageBack };
        var card = new Panel { Size = new Size(436, 460), Location = new Point(30, 30), BackColor = UiTheme.Surface };
        UiTheme.AddCardBorder(card);

        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 9,
            BackColor = UiTheme.Surface,
            Padding = new Padding(32, 28, 32, 24),
        };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));

        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 52));  // Brand row
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));  // Title "Masuk"
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));  // Username label
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // Username input
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34));  // Password label
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // Password input (with eye inside)
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32));  // Forgot password link
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));  // Login button
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));  // Status message

        var brandRow = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 2,
            RowCount = 1,
            BackColor = UiTheme.Surface,
            Margin = Padding.Empty,
        };
        brandRow.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 50));
        brandRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        brandRow.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var brandBadge = new Label
        {
            Text = "B",
            Size = new Size(40, 40),
            Anchor = AnchorStyles.Left,
            BackColor = UiTheme.Brand,
            ForeColor = Color.White,
            Font = new Font("Segoe UI", 17f, FontStyle.Bold),
            TextAlign = ContentAlignment.MiddleCenter,
            Margin = Padding.Empty,
        };
        var kicker = new Label
        {
            Text = "BEYOU  •  KASIR",
            Dock = DockStyle.Fill,
            Font = new Font("Segoe UI", 9f, FontStyle.Bold),
            ForeColor = Color.FromArgb(94, 120, 110),
            TextAlign = ContentAlignment.MiddleLeft,
        };
        brandRow.Controls.Add(brandBadge, 0, 0);
        brandRow.Controls.Add(kicker, 1, 0);

        var title = new Label
        {
            Text = "Masuk",
            Font = new Font("Segoe UI", 20f, FontStyle.Bold),
            ForeColor = UiTheme.TextDark,
            TextAlign = ContentAlignment.MiddleLeft,
            Dock = DockStyle.Fill,
        };
        var usernameLabel = new Label
        {
            Text = "Username atau email",
            Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
            ForeColor = UiTheme.Label,
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.BottomLeft,
            Margin = new Padding(0, 0, 0, 4),
        };
        var passwordLabel = new Label
        {
            Text = "Kata sandi",
            Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
            ForeColor = UiTheme.Label,
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.BottomLeft,
            Margin = new Padding(0, 0, 0, 4),
        };

        var usernameBox = UiTheme.CreateTextInputBox(_username, 38);
        usernameBox.Dock = DockStyle.Fill;
        var passwordBox = UiTheme.CreatePasswordInputBox(_password, "password", 38);
        passwordBox.Dock = DockStyle.Fill;

        _forgotPassword.LinkClicked += (_, _) => OpenPasswordRecovery();

        layout.Controls.Add(brandRow, 0, 0);
        layout.Controls.Add(title, 0, 1);
        layout.Controls.Add(usernameLabel, 0, 2);
        layout.Controls.Add(usernameBox, 0, 3);
        layout.Controls.Add(passwordLabel, 0, 4);
        layout.Controls.Add(passwordBox, 0, 5);
        layout.Controls.Add(_forgotPassword, 0, 6);
        layout.Controls.Add(_login, 0, 7);
        layout.Controls.Add(_message, 0, 8);

        _login.Click += async (_, _) => await DoLoginAsync();
        _username.KeyDown += (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; _password.Focus(); } };
        _password.KeyDown += async (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; await DoLoginAsync(); } };
        AcceptButton = _login;

        card.Controls.Add(layout);
        cardContainer.Controls.Add(card);
        Controls.Add(cardContainer);
    }

    private void OpenPasswordRecovery()
    {
        using var dialog = new PasswordRecoveryForm(_api, _username.Text);
        if (dialog.ShowDialog(this) == DialogResult.OK)
        {
            _password.Clear();
            _message.ForeColor = UiTheme.Brand;
            _message.Text = string.IsNullOrWhiteSpace(dialog.ResultMessage)
                ? "Kata sandi berhasil diubah. Silakan login dengan kata sandi baru."
                : dialog.ResultMessage;
            _password.Focus();
        }
    }

    private async Task DoLoginAsync()
    {
        if (!_login.Enabled) return;
        _login.Enabled = false;
        _login.Text = "Menghubungkan…";
        _message.Text = "Menghubungkan ke server…";
        _message.ForeColor = Color.DimGray;
        try
        {
            var user = await _api.LoginAsync(_username.Text.Trim(), _password.Text);
            var main = new CashierForm(_api, user);
            main.FormClosed += (_, _) => Close();
            Hide();
            main.Show();
        }
        catch (Exception ex)
        {
            _message.Text = ex.Message;
            _message.ForeColor = UiTheme.Danger;
            _login.Text = "Masuk";
            _login.Enabled = true;
        }
    }
}
