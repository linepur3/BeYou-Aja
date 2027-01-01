using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace BeYou.Kasir;

internal static class UiTheme
{
    public static readonly Color PageBack = Color.FromArgb(246, 247, 242);
    public static readonly Color Surface = Color.White;
    public static readonly Color Brand = Color.FromArgb(35, 80, 67);
    public static readonly Color BrandHover = Color.FromArgb(28, 66, 55);
    public static readonly Color BrandSoft = Color.FromArgb(236, 243, 237);
    public static readonly Color BrandDisabled = Color.FromArgb(148, 169, 160);
    public static readonly Color Border = Color.FromArgb(212, 220, 214);
    public static readonly Color GridLine = Color.FromArgb(231, 236, 232);
    public static readonly Color TextDark = Color.FromArgb(32, 40, 32);
    public static readonly Color TextMuted = Color.FromArgb(95, 107, 100);
    public static readonly Color Label = Color.FromArgb(55, 68, 61);
    public static readonly Color Danger = Color.Firebrick;
    public static readonly Color DangerSoft = Color.FromArgb(251, 235, 232);

    public static void StylePrimaryButton(Button button, float fontSize = 9.5f)
    {
        button.FlatStyle = FlatStyle.Flat;
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = BrandHover;
        button.BackColor = Brand;
        button.ForeColor = Color.White;
        button.Font = new Font("Segoe UI", fontSize, FontStyle.Bold);
        button.Cursor = Cursors.Hand;
        button.UseCompatibleTextRendering = false;
        button.Paint += (s, e) =>
        {
            if (s is not Button btn || btn.Enabled) return;
            using var brush = new SolidBrush(BrandDisabled);
            e.Graphics.FillRectangle(brush, btn.ClientRectangle);
            TextRenderer.DrawText(
                e.Graphics,
                btn.Text,
                btn.Font,
                btn.ClientRectangle,
                Color.White,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis);
        };
    }

    public static void StyleSecondaryButton(Button button, float fontSize = 9f)
    {
        button.FlatStyle = FlatStyle.Flat;
        button.FlatAppearance.BorderSize = 1;
        button.FlatAppearance.BorderColor = Border;
        button.FlatAppearance.MouseOverBackColor = BrandSoft;
        button.BackColor = Surface;
        button.ForeColor = Label;
        button.Font = new Font("Segoe UI", fontSize, FontStyle.Bold);
        button.Cursor = Cursors.Hand;
    }

    public static void StyleDangerButton(Button button, float fontSize = 9f)
    {
        button.FlatStyle = FlatStyle.Flat;
        button.FlatAppearance.BorderSize = 1;
        button.FlatAppearance.BorderColor = Color.FromArgb(238, 200, 196);
        button.BackColor = DangerSoft;
        button.ForeColor = Danger;
        button.Font = new Font("Segoe UI", fontSize, FontStyle.Bold);
        button.Cursor = Cursors.Hand;
    }

    public static void AddCardBorder(Control card) => AddBorder(card, Border);

    public static void AddBorder(Control control, Color color)
    {
        control.Paint += (_, e) =>
        {
            using var pen = new Pen(color, 1);
            e.Graphics.DrawRectangle(pen, 0, 0, control.Width - 1, control.Height - 1);
        };
    }

    public static Panel CreateTextInputBox(TextBox textBox, int height = 38)
    {
        var box = new Panel
        {
            Height = height,
            BackColor = Surface,
            Padding = new Padding(10, 6, 10, 6),
            Margin = Padding.Empty,
        };
        AddBorder(box, Border);
        textBox.BorderStyle = BorderStyle.None;
        textBox.BackColor = Surface;
        textBox.ForeColor = TextDark;
        textBox.Dock = DockStyle.Fill;
        box.Controls.Add(textBox);
        box.Click += (_, _) => textBox.Focus();
        return box;
    }

    public static Panel CreatePasswordInputBox(TextBox textBox, string fieldName, int height = 38)
    {
        var box = new Panel
        {
            Height = height,
            BackColor = Surface,
            Padding = new Padding(10, 4, 4, 4),
            Margin = Padding.Empty,
        };
        AddBorder(box, Border);

        textBox.BorderStyle = BorderStyle.None;
        textBox.BackColor = Surface;
        textBox.ForeColor = TextDark;
        textBox.UseSystemPasswordChar = true;
        textBox.Dock = DockStyle.Fill;
        textBox.Margin = new Padding(0, 3, 4, 0);

        var eyeBtn = new Button
        {
            Width = 34,
            Dock = DockStyle.Right,
            FlatStyle = FlatStyle.Flat,
            BackColor = Surface,
            TabStop = false,
            Cursor = Cursors.Hand,
            AccessibleName = $"Lihat {fieldName}",
            Text = "",
        };
        eyeBtn.FlatAppearance.BorderSize = 0;
        eyeBtn.FlatAppearance.MouseOverBackColor = BrandSoft;
        eyeBtn.FlatAppearance.MouseDownBackColor = BrandSoft;
        eyeBtn.Paint += (_, e) => DrawEyeIcon(e.Graphics, eyeBtn.ClientRectangle, textBox.UseSystemPasswordChar, Brand);
        eyeBtn.Click += (_, _) =>
        {
            textBox.UseSystemPasswordChar = !textBox.UseSystemPasswordChar;
            eyeBtn.AccessibleName = textBox.UseSystemPasswordChar ? $"Lihat {fieldName}" : $"Sembunyikan {fieldName}";
            eyeBtn.Invalidate();
            textBox.Focus();
        };

        var inner = new Panel { Dock = DockStyle.Fill, BackColor = Surface, Padding = new Padding(0, 3, 4, 0) };
        inner.Controls.Add(textBox);
        box.Controls.Add(inner);
        box.Controls.Add(eyeBtn);
        box.Click += (_, _) => textBox.Focus();
        return box;
    }

    public static Panel CreateSearchInputBox(TextBox textBox, int height = 36)
    {
        var box = new Panel
        {
            Height = height,
            BackColor = Surface,
            Padding = new Padding(8, 4, 10, 4),
            Margin = Padding.Empty,
        };
        AddBorder(box, Border);

        var iconBox = new Panel
        {
            Width = 24,
            Dock = DockStyle.Left,
            BackColor = Surface,
        };
        iconBox.Paint += (_, e) => DrawSearchIcon(e.Graphics, iconBox.ClientRectangle, TextMuted);

        textBox.BorderStyle = BorderStyle.None;
        textBox.BackColor = Surface;
        textBox.ForeColor = TextDark;
        textBox.Dock = DockStyle.Fill;

        var textWrap = new Panel { Dock = DockStyle.Fill, BackColor = Surface, Padding = new Padding(4, 4, 0, 0) };
        textWrap.Controls.Add(textBox);

        box.Controls.Add(textWrap);
        box.Controls.Add(iconBox);
        box.Click += (_, _) => textBox.Focus();
        return box;
    }

    public static Button CreateRefreshButton(ToolTip? toolTip = null, int size = 36)
    {
        var button = new Button
        {
            Width = size,
            Height = size,
            Text = "",
            AccessibleName = "Muat ulang",
        };
        StyleSecondaryButton(button);
        button.Paint += (_, e) => DrawRefreshIcon(e.Graphics, button.ClientRectangle, button.Enabled ? Brand : BrandDisabled);
        toolTip?.SetToolTip(button, "Muat ulang");
        return button;
    }

    public static FlowLayoutPanel CreateRequiredFieldLabel(string text, bool required = true)
    {
        var panel = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.LeftToRight,
            WrapContents = false,
            Margin = Padding.Empty,
            Padding = Padding.Empty,
        };
        panel.Controls.Add(new Label
        {
            Text = text,
            AutoSize = true,
            ForeColor = Label,
            Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
            Margin = new Padding(0, 6, 2, 0),
        });
        if (required)
        {
            panel.Controls.Add(new Label
            {
                Text = "*",
                AutoSize = true,
                ForeColor = Danger,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Margin = new Padding(0, 5, 0, 0),
            });
        }
        return panel;
    }

    public static void StyleGrid(DataGridView grid)
    {
        grid.EnableHeadersVisualStyles = false;
        grid.ColumnHeadersHeight = 40;
        grid.ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.Single;
        grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(239, 243, 240);
        grid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(54, 68, 61);
        grid.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
        grid.ColumnHeadersDefaultCellStyle.SelectionBackColor = grid.ColumnHeadersDefaultCellStyle.BackColor;
        grid.DefaultCellStyle.Font = new Font("Segoe UI", 9.5f);
        grid.DefaultCellStyle.ForeColor = TextDark;
        grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(226, 239, 230);
        grid.DefaultCellStyle.SelectionForeColor = Brand;
        grid.DefaultCellStyle.Padding = new Padding(6);
        grid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(248, 250, 248);
        grid.GridColor = GridLine;
        grid.RowTemplate.Height = 48;
    }

    private static void DrawEyeIcon(Graphics g, Rectangle bounds, bool hidden, Color color)
    {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        var cx = bounds.Width / 2f;
        var cy = bounds.Height / 2f;
        using var pen = new Pen(color, 1.6f);
        using var path = new GraphicsPath();
        path.AddBezier(cx - 8f, cy, cx - 4f, cy - 5.5f, cx + 4f, cy - 5.5f, cx + 8f, cy);
        path.AddBezier(cx + 8f, cy, cx + 4f, cy + 5.5f, cx - 4f, cy + 5.5f, cx - 8f, cy);
        g.DrawPath(pen, path);

        using var brush = new SolidBrush(color);
        g.FillEllipse(brush, cx - 2.3f, cy - 2.3f, 4.6f, 4.6f);

        if (!hidden)
        {
            using var slashPen = new Pen(color, 1.7f);
            g.DrawLine(slashPen, cx - 7f, cy + 6f, cx + 7f, cy - 6f);
        }
    }

    private static void DrawSearchIcon(Graphics g, Rectangle bounds, Color color)
    {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        var cx = bounds.Width / 2f - 1.5f;
        var cy = bounds.Height / 2f - 1.5f;
        using var pen = new Pen(color, 1.7f);
        pen.StartCap = LineCap.Round;
        pen.EndCap = LineCap.Round;
        g.DrawEllipse(pen, cx - 5f, cy - 5f, 10f, 10f);
        g.DrawLine(pen, cx + 3.6f, cy + 3.6f, cx + 7.5f, cy + 7.5f);
    }

    private static void DrawRefreshIcon(Graphics g, Rectangle bounds, Color color)
    {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        var cx = bounds.Width / 2f;
        var cy = bounds.Height / 2f;
        var r = 6.5f;
        using var pen = new Pen(color, 1.8f);
        pen.StartCap = LineCap.Round;
        pen.EndCap = LineCap.Round;
        g.DrawArc(pen, cx - r, cy - r, r * 2, r * 2, -45f, 285f);

        using var brush = new SolidBrush(color);
        var tip = new PointF(cx + r * 0.72f, cy - r * 0.70f);
        var arrow = new[]
        {
            new PointF(tip.X + 1.5f, tip.Y + 2.5f),
            new PointF(tip.X + 2.2f, tip.Y - 3.6f),
            new PointF(tip.X - 3.6f, tip.Y - 1.2f),
        };
        g.FillPolygon(brush, arrow);
    }
}
