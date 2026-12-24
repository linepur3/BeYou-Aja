using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal sealed class CustomerCreateForm : Form
{
    private readonly ApiClient _api;
    private readonly TextBox _name = new() { PlaceholderText = "Contoh: Kevin Pratama" };
    private readonly TextBox _phone = new() { PlaceholderText = "Contoh: +62 812 3456 7890", MaxLength = 30 };
    private readonly TextBox _address = new() { Multiline = true, ScrollBars = ScrollBars.Vertical, PlaceholderText = "Masukkan alamat lengkap pelanggan" };
    private readonly Label _message = new() { ForeColor = Color.Firebrick, AutoEllipsis = true, Dock = DockStyle.Fill };
    private readonly Button _save = new() { Text = "Simpan pelanggan", Width = 160, Height = 38 };

    public CustomerDto? CreatedCustomer { get; private set; }

    public CustomerCreateForm(ApiClient api)
    {
        _api = api;
        Text = "Pelanggan baru";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        AutoScaleMode = AutoScaleMode.Font;
        ClientSize = new Size(600, 460);
        BackColor = Color.FromArgb(246, 247, 242);

        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(24), ColumnCount = 2, RowCount = 6 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 150));
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 60));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 72));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 126));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var title = new Label
        {
            Text = "Tambah pelanggan",
            Dock = DockStyle.Fill,
            Font = new Font("Segoe UI", 17, FontStyle.Bold),
            ForeColor = Color.FromArgb(35, 80, 67),
            TextAlign = ContentAlignment.MiddleLeft
        };
        layout.Controls.Add(title, 0, 0);
        layout.SetColumnSpan(title, 2);
        layout.Controls.Add(CreateLabel("Nama pelanggan *"), 0, 1);
        layout.Controls.Add(StyleInput(_name), 1, 1);
        layout.Controls.Add(CreateLabel("Nomor telepon"), 0, 2);
        layout.Controls.Add(StyleInput(_phone), 1, 2);
        layout.Controls.Add(CreateLabel("Alamat (opsional)"), 0, 3);
        layout.Controls.Add(StyleInput(_address), 1, 3);
        layout.Controls.Add(_message, 0, 4);
        layout.SetColumnSpan(_message, 2);

        var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft, WrapContents = false };
        var cancel = new Button { Text = "Batal", Width = 90, Height = 38, DialogResult = DialogResult.Cancel };
        cancel.FlatStyle = FlatStyle.Flat;
        cancel.FlatAppearance.BorderColor = Color.FromArgb(216, 225, 219);
        cancel.BackColor = Color.White;
        _save.Click += async (_, _) => await SaveAsync();
        _save.FlatStyle = FlatStyle.Flat;
        _save.FlatAppearance.BorderSize = 0;
        _save.BackColor = Color.FromArgb(35, 80, 67);
        _save.ForeColor = Color.White;
        actions.Controls.Add(cancel);
        actions.Controls.Add(_save);
        layout.Controls.Add(actions, 0, 5);
        layout.SetColumnSpan(actions, 2);
        Controls.Add(layout);
        AcceptButton = _save;
        CancelButton = cancel;
    }

    private static Label CreateLabel(string text) => new()
    {
        Text = text,
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleLeft,
        ForeColor = Color.FromArgb(55, 68, 61),
        Font = new Font("Segoe UI", 9.5f, FontStyle.Bold)
    };

    private static TextBox StyleInput(TextBox input)
    {
        input.Dock = DockStyle.Fill;
        input.Margin = new Padding(0, 8, 0, 8);
        input.Font = new Font("Segoe UI", 10);
        input.BorderStyle = BorderStyle.FixedSingle;
        return input;
    }

    private async Task SaveAsync()
    {
        var name = _name.Text.Trim();
        if (name.Length == 0)
        {
            _message.Text = "Nama pelanggan wajib diisi.";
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
                no_telepon = string.IsNullOrWhiteSpace(_phone.Text) ? null : _phone.Text.Trim(),
                alamat = string.IsNullOrWhiteSpace(_address.Text) ? null : _address.Text.Trim(),
            });
            DialogResult = DialogResult.OK;
            Close();
        }
        catch (Exception ex)
        {
            _message.ForeColor = Color.Firebrick;
            _message.Text = ex.Message;
            _save.Enabled = true;
        }
    }
}
