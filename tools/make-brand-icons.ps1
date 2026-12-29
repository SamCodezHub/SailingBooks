$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'assets\icon-header.png'
$iconPng = Join-Path $root 'assets\icon.png'
$iconIco = Join-Path $root 'assets\icon.ico'
$res = Join-Path $root 'android\app\src\main\res'

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public static class SailingBrandIcons {
    public static Bitmap Render(Image source, int size, bool transparent, float scale) {
        var bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        using (var graphics = Graphics.FromImage(bitmap)) {
            graphics.Clear(transparent ? Color.Transparent : Color.FromArgb(4, 17, 33));
            graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            graphics.SmoothingMode = SmoothingMode.HighQuality;
            graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
            float fit = Math.Min((float)size / source.Width, (float)size / source.Height) * scale;
            float width = source.Width * fit, height = source.Height * fit;
            graphics.DrawImage(source, (size - width) / 2f, (size - height) / 2f, width, height);
        }
        return bitmap;
    }

    public static Bitmap RenderSplash(Image source, int width, int height, float scale) {
        var bitmap = new Bitmap(width, height, PixelFormat.Format32bppArgb);
        using (var graphics = Graphics.FromImage(bitmap)) {
            graphics.Clear(Color.FromArgb(4, 17, 33));
            graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            graphics.SmoothingMode = SmoothingMode.HighQuality;
            graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
            float fit = Math.Min((float)width / source.Width, (float)height / source.Height) * scale;
            float drawWidth = source.Width * fit, drawHeight = source.Height * fit;
            graphics.DrawImage(source, (width - drawWidth) / 2f, (height - drawHeight) / 2f, drawWidth, drawHeight);
        }
        return bitmap;
    }

    public static byte[] MakeDib(Bitmap bitmap) {
        int size = bitmap.Width, rowMask = ((size + 31) / 32) * 4;
        using (var memory = new MemoryStream())
        using (var writer = new BinaryWriter(memory)) {
            writer.Write((uint)40); writer.Write(size); writer.Write(size * 2);
            writer.Write((ushort)1); writer.Write((ushort)32); writer.Write((uint)0);
            writer.Write((uint)(size * size * 4)); writer.Write(0); writer.Write(0);
            writer.Write((uint)0); writer.Write((uint)0);
            for (int y = size - 1; y >= 0; y--) for (int x = 0; x < size; x++) {
                Color c = bitmap.GetPixel(x, y);
                writer.Write(c.B); writer.Write(c.G); writer.Write(c.R); writer.Write(c.A);
            }
            writer.Write(new byte[rowMask * size]);
            return memory.ToArray();
        }
    }

    public static void MakeIco(string file, Image source) {
        int[] sizes = {16, 24, 32, 48, 64, 128, 256};
        var payloads = new byte[sizes.Length][];
        for (int i = 0; i < sizes.Length; i++) using (var bmp = Render(source, sizes[i], false, 1f)) payloads[i] = MakeDib(bmp);
        using (var stream = File.Create(file)) using (var writer = new BinaryWriter(stream)) {
            writer.Write((ushort)0); writer.Write((ushort)1); writer.Write((ushort)sizes.Length);
            int offset = 6 + sizes.Length * 16;
            for (int i = 0; i < sizes.Length; i++) {
                int size = sizes[i]; writer.Write((byte)(size == 256 ? 0 : size));
                writer.Write((byte)(size == 256 ? 0 : size)); writer.Write((byte)0); writer.Write((byte)0);
                writer.Write((ushort)1); writer.Write((ushort)32); writer.Write((uint)payloads[i].Length);
                writer.Write((uint)offset); offset += payloads[i].Length;
            }
            foreach (byte[] payload in payloads) writer.Write(payload);
        }
    }
}
'@ -ReferencedAssemblies @([System.Drawing.Bitmap].Assembly.Location)

if (!(Test-Path -LiteralPath $source)) { throw 'assets/icon-header.png is missing' }
$brand = [System.Drawing.Image]::FromFile($source)
try {
    $highRes = [SailingBrandIcons]::Render($brand, 1024, $false, 1.0)
    try { $highRes.Save($iconPng, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $highRes.Dispose() }
    [SailingBrandIcons]::MakeIco($iconIco, $brand)

    if (Test-Path -LiteralPath $res) {
        $densities = @(
            @{ Dir='mipmap-mdpi'; Legacy=48; Adaptive=108 },
            @{ Dir='mipmap-hdpi'; Legacy=72; Adaptive=162 },
            @{ Dir='mipmap-xhdpi'; Legacy=96; Adaptive=216 },
            @{ Dir='mipmap-xxhdpi'; Legacy=144; Adaptive=324 },
            @{ Dir='mipmap-xxxhdpi'; Legacy=192; Adaptive=432 }
        )
        foreach ($density in $densities) {
            $directory = Join-Path $res $density.Dir
            if (!(Test-Path -LiteralPath $directory)) { continue }
            foreach ($name in @('ic_launcher.png','ic_launcher_round.png')) {
                $bitmap = [SailingBrandIcons]::Render($brand, $density.Legacy, $false, 1.0)
                try { $bitmap.Save((Join-Path $directory $name), [System.Drawing.Imaging.ImageFormat]::Png) } finally { $bitmap.Dispose() }
            }
            $foreground = [SailingBrandIcons]::Render($brand, $density.Adaptive, $true, 0.9)
            try { $foreground.Save((Join-Path $directory 'ic_launcher_foreground.png'), [System.Drawing.Imaging.ImageFormat]::Png) } finally { $foreground.Dispose() }
        }
        Get-ChildItem -LiteralPath $res -Recurse -File -Filter '*splash*.png' | ForEach-Object {
            $existing = [System.Drawing.Image]::FromFile($_.FullName)
            $width = $existing.Width; $height = $existing.Height; $existing.Dispose()
            $bitmap = [SailingBrandIcons]::RenderSplash($brand, $width, $height, 0.3)
            try { $bitmap.Save($_.FullName, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $bitmap.Dispose() }
        }
        $values = Join-Path $res 'values'
        if (Test-Path -LiteralPath $values) {
            [IO.File]::WriteAllText((Join-Path $values 'ic_launcher_background.xml'), "<?xml version=`"1.0`" encoding=`"utf-8`"?>`n<resources>`n    <color name=`"ic_launcher_background`">#041121</color>`n</resources>`n")
        }
    }
} finally { $brand.Dispose() }

Write-Output 'Generated app, Windows and Android icons from the supplied Sailing Books mark.'
