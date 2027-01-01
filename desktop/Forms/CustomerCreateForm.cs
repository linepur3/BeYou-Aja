using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class CustomerCreateForm : Form
{
    private readonly ApiClient _api;
    private readonly TextBox _name = new() { PlaceholderText = "Contoh: Kevin Pratama", Font = new Font("Segoe UI", 10f) };
    private readonly TextBox _phone = new() { PlaceholderText = "Contoh: 081234567890", MaxLength = 20, Font = new Font("Segoe UI", 10f) };
    private readonly TextBox _address = new() { Multiline = true, ScrollBars = ScrollBars.Vertical, PlaceholderText = "Masukkan alamat lengkap pelanggan", Font = new Font("Segoe UI", 10f) };
    private readonly Label _message = new() { ForeColor = UiTheme.Danger, AutoEllipsis = true, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Button _save = new() { Text = "Simpan pelanggan", AutoSize = true, MinimumSize = new Size(160, 40), Padding = new Padding(16, 0, 16, 0) };

    public CustomerDto? CreatedCustomer { get; private set; }

    public CustomerCreateForm(ApiClient api)
    {
        _api = api;
        Text = "BeYou | Pelanggan Baru";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        AutoScaleMode = AutoScaleMode.Font;
        ClientSize = new Size(620, 480);
        BackColor = UiTheme.PageBack;
        Font = new Font("Segoe UI", 9.5f);

        var outerPad = new Panel { Dock = DockStyle.Fill, Padding = new Padding(22), BackColor = UiTheme.PageBack };
        var card = new Panel { Dock = DockStyle.Fill, Padding = new Padding(28, 24, 28, 22), BackColor = UiTheme.Surface };
        UiTheme.AddCardBorder(card);

        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 6, BackColor = UiTheme.Surface };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 168));
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 54));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 54));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 128));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 42));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var title = new Label
        {
            Text = "Tambah pelanggan",
            Dock = DockStyle.Fill,
            Font = new Font("Segoe UI", 17.5f, FontStyle.Bold),
            ForeColor = UiTheme.Brand,
            TextAlign = ContentAlignment.MiddleLeft,
        };
        layout.Controls.Add(title, 0, 0);
        layout.SetColumnSpan(title, 2);

        layout.Controls.Add(UiTheme.CreateRequiredFieldLabel("Nama pelanggan", required: true), 0, 1);
        var nameBox = UiTheme.CreateTextInputBox(_name, 38);
        nameBox.Dock = DockStyle.Fill;
        nameBox.Margin = new Padding(0, 6, 0, 6);
        layout.Controls.Add(nameBox, 1, 1);

        layout.Controls.Add(UiTheme.CreateRequiredFieldLabel("Nomor telepon", required: true), 0, 2);
        var phoneBox = UiTheme.CreateTextInputBox(_phone, 38);
        phoneBox.Dock = DockStyle.Fill;
        phoneBox.Margin = new Padding(0, 6, 0, 6);
        layout.Controls.Add(phoneBox, 1, 2);

        layout.Controls.Add(UiTheme.CreateRequiredFieldLabel("Alamat (opsional)", required: false), 0, 3);
        var addressBox = UiTheme.CreateTextInputBox(_address, 112);
        addressBox.Dock = DockStyle.Fill;
        addressBox.Margin = new Padding(0, 6, 0, 6);
        layout.Controls.Add(addressBox, 1, 3);

        layout.Controls.Add(_message, 0, 4);
        layout.SetColumnSpan(_message, 2);

        var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft, WrapContents = false, Padding = new Padding(0, 6, 0, 0) };
        var cancel = new Button { Text = "Batal", AutoSize = true, MinimumSize = new Size(96, 40), Padding = new Padding(14, 0, 14, 0), DialogResult = DialogResult.Cancel };
        UiTheme.StyleSecondaryButton(cancel);
        cancel.Margin = new Padding(10, 0, 0, 0);
        _save.Click += async (_, _) => await SaveAsync();
        UiTheme.StylePrimaryButton(_save);
        actions.Controls.Add(cancel);
        actions.Controls.Add(_save);
        layout.Controls.Add(actions, 0, 5);
        layout.SetColumnSpan(actions, 2);

        card.Controls.Add(layout);
        outerPad.Controls.Add(card);
        Controls.Add(outerPad);
        AcceptButton = _save;
        CancelButton = cancel;
    }

    private async Task SaveAsync()
    {
        var name = _name.Text.Trim();
        var phone = _phone.Text.Trim();
        if (name.Length == 0)
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = "Nama pelanggan wajib diisi.";
            _name.Focus();
            return;
        }
        if (phone.Length == 0)
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = "Nomor telepon wajib diisi.";
            _phone.Focus();
            return;
        }
        if (!phone.All(char.IsDigit))
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = "Nomor telepon hanya boleh berisi angka (tanpa spasi atau tanda +).";
            _phone.Focus();
            return;
        }

        _save.Enabled = false;
        _message.ForeColor = Color.DimGray;
        _message.Text = "Menyimpan pelanggan…";
        try
        {
            CreatedCustomer = await _api.PostAsync<CustomerDto>("pelanggan", new
            {
                nama_pelanggan = name,
                no_telepon = phone,
                alamat = string.IsNullOrWhiteSpace(_address.Text) ? null : _address.Text.Trim(),
            });
            DialogResult = DialogResult.OK;
            Close();
        }
        catch (Exception ex)
        {
            _message.ForeColor = UiTheme.Danger;
            _message.Text = ex.Message;
            _save.Enabled = true;
        }
    }
}
