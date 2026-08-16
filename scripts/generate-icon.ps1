param(
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\build')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$resolvedOutput = [System.IO.Path]::GetFullPath($OutputDirectory)
[System.IO.Directory]::CreateDirectory($resolvedOutput) | Out-Null
$pngPath = Join-Path $resolvedOutput 'icon.png'
$icoPath = Join-Path $resolvedOutput 'icon.ico'

$bitmap = [System.Drawing.Bitmap]::new(
  256,
  256,
  [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)

$path = [System.Drawing.Drawing2D.GraphicsPath]::new()
$diameter = 58
$path.AddArc(12, 12, $diameter, $diameter, 180, 90)
$path.AddArc(186, 12, $diameter, $diameter, 270, 90)
$path.AddArc(186, 186, $diameter, $diameter, 0, 90)
$path.AddArc(12, 186, $diameter, $diameter, 90, 90)
$path.CloseFigure()

$background = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 239, 232, 217))
$border = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 178, 154, 106), 5)
$border.Alignment = [System.Drawing.Drawing2D.PenAlignment]::Inset
$graphics.FillPath($background, $path)
$graphics.DrawPath($border, $path)

$orbitPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 128, 106, 67), 9)
foreach ($rotation in @(0, 60, 120)) {
  $state = $graphics.Save()
  $graphics.TranslateTransform(128, 128)
  $graphics.RotateTransform($rotation)
  $graphics.DrawEllipse($orbitPen, -68, -23, 136, 46)
  $graphics.Restore($state)
}

$centerBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 159, 134, 88))
$graphics.FillEllipse($centerBrush, 113, 113, 30, 30)
$highlight = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(125, 255, 255, 255), 3)
$graphics.DrawArc($highlight, 24, 20, 208, 208, 205, 105)

$bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)

$pngBytes = [System.IO.File]::ReadAllBytes($pngPath)
$stream = [System.IO.MemoryStream]::new()
$writer = [System.IO.BinaryWriter]::new($stream)
$writer.Write([UInt16]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]1)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]32)
$writer.Write([UInt32]$pngBytes.Length)
$writer.Write([UInt32]22)
$writer.Write($pngBytes)
$writer.Flush()
[System.IO.File]::WriteAllBytes($icoPath, $stream.ToArray())

$writer.Dispose()
$stream.Dispose()
$highlight.Dispose()
$centerBrush.Dispose()
$orbitPen.Dispose()
$border.Dispose()
$background.Dispose()
$path.Dispose()
$graphics.Dispose()
$bitmap.Dispose()

Write-Output "Generated $pngPath"
Write-Output "Generated $icoPath"
