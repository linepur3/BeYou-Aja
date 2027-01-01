using System;
using System.Drawing;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class PasswordRecoveryForm : Form
{
    private readonly ApiClient _api;
    private bool _isResetMode;
    private bool _pending;
    private string _resetToken = "";
    private string _submittedEmail = "";

    private readonly Panel _cardContainer = new() { Dock = DockStyle.Fill, BackColor = UiTheme.PageBack };
    private readonly Panel _card = new() { BackColor = UiTheme.Surface };

    private readonly LinkLabel _backLink = new()
    {
        Text = "‹  Kembali ke Login",
        AutoSize = true,
        Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
        LinkColor = UiTheme.Brand,
        ActiveLinkColor = UiTheme.BrandHover,
        VisitedLinkColor = UiTheme.Brand,
        LinkBehavior = LinkBehavior.HoverUnderline,
        Cursor = Cursors.Hand,
        Anchor = AnchorStyles.Left | AnchorStyles.Top,
    };

    private readonly Label _titleLabel = new()
    {
        Font = new Font("Segoe UI", 17f, FontStyle.Bold),
        ForeColor = UiTheme.TextDark,
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.BottomLeft,
    };

    private readonly Label _descLabel = new()
    {
        Font = new Font("Segoe UI", 9.25f, FontStyle.Regular),
        ForeColor = UiTheme.TextMuted,
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.TopLeft,
    };

    private readonly TableLayoutPanel _forgotFields = new()
    {
        Dock = DockStyle.Fill,
        ColumnCount = 1,
        RowCount = 2,
        BackColor = UiTheme.Surface,
        Margin = Padding.Empty,
    };

    private readonly TableLayoutPanel _resetFields = new()
    {
        Dock = DockStyle.Fill,
        ColumnCount = 1,
        RowCount = 6,
        BackColor = UiTheme.Surface,
        Margin = Padding.Empty,
        Visible = false,
    };

    private readonly TextBox _emailInput = new()
    {
        PlaceholderText = "nama@email.com",
        Font = new Font("Segoe UI", 10.5f),
    };

    private readonly Label _otpLabel = CreateFieldLabel("Kode OTP (6 digit)");
    private readonly TextBox _otpInput = new()
    {
        PlaceholderText = "000000",
        MaxLength = 6,
        Font = new Font("Segoe UI", 12f, FontStyle.Bold),
        TextAlign = HorizontalAlignment.Center,
    };
    private Panel _otpBox = null!;

    private readonly TextBox _newPasswordInput = new()
    {
        PlaceholderText = "Minimal 8 karakter",
        Font = new Font("Segoe UI", 10.5f),
    };

    private readonly TextBox _confirmPasswordInput = new()
    {
        PlaceholderText = "Ulangi kata sandi baru",
        Font = new Font("Segoe UI", 10.5f),
    };

    private readonly Label _statusLabel = new()
    {
        Dock = DockStyle.Fill,
        Font = new Font("Segoe UI", 9f),
        ForeColor = UiTheme.Danger,
        TextAlign = ContentAlignment.MiddleLeft,
        Margin = new Padding(0, 4, 0, 4),
    };

    private readonly Button _submitButton = new()
    {
        Dock = DockStyle.Fill,
        Margin = new Padding(0, 4, 0, 0),
    };

    private readonly LinkLabel _resendOtpLink = new()
    {
        Text = "Kirim ulang kode OTP",
        AutoSize = true,
        Font = new Font("Segoe UI", 9f, FontStyle.Bold),
        LinkColor = UiTheme.Brand,
        ActiveLinkColor = UiTheme.BrandHover,
        VisitedLinkColor = UiTheme.Brand,
        LinkBehavior = LinkBehavior.HoverUnderline,
        Cursor = Cursors.Hand,
        Anchor = AnchorStyles.None,
        Visible = false,
    };

    private readonly TableLayoutPanel _formGrid = new()
    {
        Dock = DockStyle.Fill,
        ColumnCount = 1,
        RowCount = 8,
        BackColor = UiTheme.Surface,
        Padding = new Padding(32, 24, 32, 22),
    };

    public string ResultMessage { get; private set; } = "";

    public PasswordRecoveryForm(ApiClient api, string? initialEmail = null)
    {
        _api = api;
        Text = "BeYou | Lupa Kata Sandi";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ClientSize = new Size(496, 616);
        BackColor = UiTheme.PageBack;
        Font = new Font("Segoe UI", 9.5f);

        if (!string.IsNullOrWhiteSpace(initialEmail) && IsValidEmail(initialEmail))
        {
            _emailInput.Text = initialEmail.Trim();
        }

        UiTheme.StylePrimaryButton(_submitButton, 10f);

        _card.Size = new Size(436, 556);
        _card.Location = new Point(30, 30);
        UiTheme.AddCardBorder(_card);

        BuildLayout();
        WireEvents();
        ApplyMode();

        Shown += (_, _) => _emailInput.Focus();
    }

    private void BuildLayout()
    {
        _formGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));   // 0: back link
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 52));   // 1: brand row
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));   // 2: title
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 46));   // 3: description
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 212));  // 4: fields container
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 52));   // 5: status message
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));   // 6: submit button
        _formGrid.RowStyles.Add(new RowStyle(SizeType.Percent, 100));   // 7: resend OTP link

        _formGrid.Controls.Add(_backLink, 0, 0);

        var brandRow = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 2,
            RowCount = 1,
            BackColor = UiTheme.Surface,
            Margin = new Padding(0, 4, 0, 0),
        };
        brandRow.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 48));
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
        _formGrid.Controls.Add(brandRow, 0, 1);

        _formGrid.Controls.Add(_titleLabel, 0, 2);
        _formGrid.Controls.Add(_descLabel, 0, 3);

        // Forgot fields
        _forgotFields.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        _forgotFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 28));
        _forgotFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));
        _forgotFields.Padding = new Padding(0, 12, 0, 0);
        _forgotFields.Controls.Add(CreateFieldLabel("Email terdaftar"), 0, 0);
        var emailBox = UiTheme.CreateTextInputBox(_emailInput, 38);
        emailBox.Dock = DockStyle.Fill;
        _forgotFields.Controls.Add(emailBox, 0, 1);

        // Reset fields (OTP + New Password + Confirm Password, all with eye inside)
        _resetFields.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        _resetFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 24));  // 0: OTP label
        _resetFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 42));  // 1: OTP input
        _resetFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));  // 2: New password label
        _resetFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 3: New password box
        _resetFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));  // 4: Confirm label
        _resetFields.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));  // 5: Confirm box

        _otpBox = UiTheme.CreateTextInputBox(_otpInput, 40);
        _otpBox.Dock = DockStyle.Fill;
        var newPassBox = UiTheme.CreatePasswordInputBox(_newPasswordInput, "password baru", 38);
        newPassBox.Dock = DockStyle.Fill;
        var confirmPassBox = UiTheme.CreatePasswordInputBox(_confirmPasswordInput, "konfirmasi password", 38);
        confirmPassBox.Dock = DockStyle.Fill;

        _resetFields.Controls.Add(_otpLabel, 0, 0);
        _resetFields.Controls.Add(_otpBox, 0, 1);
        _resetFields.Controls.Add(CreateFieldLabel("Kata sandi baru"), 0, 2);
        _resetFields.Controls.Add(newPassBox, 0, 3);
        _resetFields.Controls.Add(CreateFieldLabel("Konfirmasi kata sandi"), 0, 4);
        _resetFields.Controls.Add(confirmPassBox, 0, 5);

        var fieldsHost = new Panel { Dock = DockStyle.Fill, BackColor = UiTheme.Surface, Margin = Padding.Empty };
        fieldsHost.Controls.Add(_forgotFields);
        fieldsHost.Controls.Add(_resetFields);
        _formGrid.Controls.Add(fieldsHost, 0, 4);

        _formGrid.Controls.Add(_statusLabel, 0, 5);
        _formGrid.Controls.Add(_submitButton, 0, 6);
        _formGrid.Controls.Add(_resendOtpLink, 0, 7);

        _card.Controls.Add(_formGrid);
        _cardContainer.Controls.Add(_card);
        Controls.Add(_cardContainer);
        AcceptButton = _submitButton;
    }

    private static Label CreateFieldLabel(string text) => new()
    {
        Text = text,
        Dock = DockStyle.Fill,
        Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
        ForeColor = UiTheme.Label,
        TextAlign = ContentAlignment.BottomLeft,
        Margin = new Padding(0, 0, 0, 4),
    };

    private void WireEvents()
    {
        _backLink.LinkClicked += (_, _) =>
        {
            if (_isResetMode)
            {
                _isResetMode = false;
                _resetToken = "";
                _otpInput.Clear();
                _newPasswordInput.Clear();
                _confirmPasswordInput.Clear();
                _statusLabel.Text = "";
                ApplyMode();
                _emailInput.Focus();
                return;
            }
            DialogResult = DialogResult.Cancel;
            Close();
        };

        _emailInput.TextChanged += (_, _) => UpdateSubmitState();
        _otpInput.TextChanged += (_, _) =>
        {
            var digits = new string(_otpInput.Text.Where(char.IsDigit).Take(6).ToArray());
            if (_otpInput.Text != digits)
            {
                _otpInput.Text = digits;
                _otpInput.SelectionStart = digits.Length;
            }
            UpdateSubmitState();
        };
        _newPasswordInput.TextChanged += (_, _) => UpdateSubmitState();
        _confirmPasswordInput.TextChanged += (_, _) => UpdateSubmitState();

        _submitButton.Click += async (_, _) => await SubmitAsync();
        _resendOtpLink.LinkClicked += async (_, _) => await ResendOtpAsync();
    }

    private void ApplyMode()
    {
        _forgotFields.Visible = !_isResetMode;
        _resetFields.Visible = _isResetMode;

        var needsOtp = _isResetMode && string.IsNullOrEmpty(_resetToken);
        _otpLabel.Visible = needsOtp;
        _otpBox.Visible = needsOtp;
        _resendOtpLink.Visible = needsOtp;

        if (_isResetMode)
        {
            Text = "BeYou | Kata Sandi Baru";
            _titleLabel.Text = "Verifikasi & kata sandi baru";
            _descLabel.Text = needsOtp
                ? $"Masukkan kode OTP 6 digit yang dikirim ke {_submittedEmail} beserta kata sandi baru."
                : "Gunakan kata sandi baru untuk mengamankan akunmu.";
            _backLink.Text = "‹  Ganti email";
        }
        else
        {
            Text = "BeYou | Lupa Kata Sandi";
            _titleLabel.Text = "Lupa kata sandi?";
            _descLabel.Text = "Masukkan email yang terdaftar. Kami akan mengirim kode OTP 6 digit ke Gmail Anda.";
            _backLink.Text = "‹  Kembali ke Login";
        }

        UpdateSubmitState();
    }

    private void UpdateSubmitState()
    {
        if (_pending)
        {
            _submitButton.Enabled = false;
            _submitButton.Text = "Memproses…";
            _resendOtpLink.Enabled = false;
            return;
        }

        _resendOtpLink.Enabled = true;
        bool canSubmit;
        if (_isResetMode)
        {
            var hasToken = !string.IsNullOrEmpty(_resetToken);
            var hasOtp = Regex.IsMatch(_otpInput.Text.Trim(), @"^\d{6}$");
            var pass = _newPasswordInput.Text;
            var confirm = _confirmPasswordInput.Text;
            canSubmit = (hasToken || hasOtp) && pass.Length >= 8 && pass.Length <= 128 && pass == confirm;
            _submitButton.Text = "Simpan kata sandi";
        }
        else
        {
            canSubmit = IsValidEmail(_emailInput.Text);
            _submitButton.Text = "Kirim kode verifikasi";
        }

        _submitButton.Enabled = canSubmit;
        _submitButton.BackColor = canSubmit ? UiTheme.Brand : UiTheme.BrandDisabled;
    }

    private async Task SubmitAsync()
    {
        if (_pending) return;
        if (_isResetMode) await SubmitResetAsync();
        else await SubmitForgotAsync();
    }

    private async Task SubmitForgotAsync()
    {
        var email = _emailInput.Text.Trim();
        if (!IsValidEmail(email))
        {
            ShowError("Masukkan alamat email yang valid.");
            return;
        }

        _pending = true;
        _statusLabel.Text = "";
        UpdateSubmitState();

        try
        {
            var result = await _api.RequestPasswordResetAsync(email);
            _submittedEmail = email;
            _resetToken = result.ResetToken ?? "";
            _otpInput.Text = result.DevOtp ?? "";
            _isResetMode = true;
            ShowNotice(!string.IsNullOrEmpty(_resetToken)
                ? "Mode development: tautan reset lokal aktif. Silakan buat kata sandi baru."
                : "Jika email terdaftar, kode OTP 6 digit telah dikirim ke Gmail Anda. Periksa kotak masuk atau folder spam.");
            _pending = false;
            ApplyMode();
            if (string.IsNullOrEmpty(_resetToken) && string.IsNullOrEmpty(_otpInput.Text))
            {
                _otpInput.Focus();
            }
            else
            {
                _newPasswordInput.Focus();
            }
        }
        catch (Exception ex)
        {
            ShowError(ex.Message);
        }
        finally
        {
            _pending = false;
            UpdateSubmitState();
        }
    }

    private async Task ResendOtpAsync()
    {
        if (_pending || string.IsNullOrWhiteSpace(_submittedEmail)) return;
        _pending = true;
        _statusLabel.Text = "";
        UpdateSubmitState();
        try
        {
            var result = await _api.RequestPasswordResetAsync(_submittedEmail);
            _resetToken = result.ResetToken ?? "";
            if (!string.IsNullOrEmpty(result.DevOtp)) _otpInput.Text = result.DevOtp;
            ShowNotice("Kode verifikasi baru telah dikirim. Periksa kotak masuk Gmail Anda.");
        }
        catch (Exception ex)
        {
            ShowError(ex.Message);
        }
        finally
        {
            _pending = false;
            UpdateSubmitState();
        }
    }

    private async Task SubmitResetAsync()
    {
        var pass = _newPasswordInput.Text;
        if (pass.Length < 8 || pass.Length > 128)
        {
            ShowError("Kata sandi baru harus berisi 8–128 karakter.");
            return;
        }
        if (pass != _confirmPasswordInput.Text)
        {
            ShowError("Konfirmasi kata sandi tidak sama.");
            return;
        }

        var otp = _otpInput.Text.Trim();
        if (string.IsNullOrEmpty(_resetToken) && !Regex.IsMatch(otp, @"^\d{6}$"))
        {
            ShowError("Masukkan 6 digit kode OTP dari email Anda.");
            return;
        }

        _pending = true;
        _statusLabel.Text = "";
        UpdateSubmitState();

        try
        {
            ResultMessage = !string.IsNullOrEmpty(_resetToken)
                ? await _api.ResetPasswordAsync(_resetToken, pass)
                : await _api.ResetPasswordWithOtpAsync(_submittedEmail, otp, pass);
            _resetToken = "";
            DialogResult = DialogResult.OK;
            Close();
        }
        catch (Exception ex)
        {
            ShowError(ex.Message);
        }
        finally
        {
            _pending = false;
            UpdateSubmitState();
        }
    }

    private void ShowError(string message)
    {
        _statusLabel.ForeColor = UiTheme.Danger;
        _statusLabel.Text = message;
    }

    private void ShowNotice(string message)
    {
        _statusLabel.ForeColor = UiTheme.Brand;
        _statusLabel.Text = message;
    }

    private static bool IsValidEmail(string value)
    {
        var trimmed = value.Trim();
        return trimmed.Length <= 254 && Regex.IsMatch(trimmed, @"^[^\s@]+@[^\s@]+\.[^\s@]+$");
    }
}
