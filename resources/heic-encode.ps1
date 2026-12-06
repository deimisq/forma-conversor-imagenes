# Encodes PNG files to HEIC with the Windows built-in WinRT HEIF encoder (needs the HEVC Video Extensions).
# Long-lived mode: one JSON job per stdin line {id,input,output,quality}; one JSON result per stdout line {id,ok,error}.
# -Probe prints {"available":bool,"reason":string} and exits. Nothing is read from or sent to the network.
param([switch]$Probe)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
foreach ($name in 'Windows.Graphics.Imaging.BitmapEncoder, Windows.Graphics.Imaging', 'Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging', 'Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging', 'Windows.Graphics.Imaging.BitmapPixelFormat, Windows.Graphics.Imaging', 'Windows.Graphics.Imaging.BitmapPropertySet, Windows.Graphics.Imaging', 'Windows.Graphics.Imaging.BitmapTypedValue, Windows.Graphics.Imaging', 'Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams', 'Windows.Storage.Streams.DataReader, Windows.Storage.Streams') {
  $null = Invoke-Expression "[$name, ContentType = WindowsRuntime]"
}
# Plain AsTask overload resolution fails in Windows PowerShell 5.1, so bind the generic method by reflection.
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asAction = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and -not $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Operation($operation, $type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation)); $task.Wait(-1) | Out-Null; $task.Result }
function Wait-Action($action) { $asAction.Invoke($null, @($action)).Wait(-1) | Out-Null }
function Write-Result($writer, $id, $ok, $message) {
  $writer.WriteLine((@{ id = $id; ok = $ok; error = $message } | ConvertTo-Json -Compress))
}

if ($Probe) {
  $out = New-Object System.IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
  try {
    $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    $probeEncoder = Wait-Operation ([Windows.Graphics.Imaging.BitmapEncoder]::CreateAsync([Windows.Graphics.Imaging.BitmapEncoder]::HeifEncoderId, $stream)) ([Windows.Graphics.Imaging.BitmapEncoder])
    # Creating the encoder succeeds without the HEVC extension (e.g. CI runners); only encoding a pixel proves it works.
    $probeEncoder.SetSoftwareBitmap((New-Object Windows.Graphics.Imaging.SoftwareBitmap ([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8), 16, 16))
    Wait-Action ($probeEncoder.FlushAsync())
    $out.WriteLine('{"available":true,"reason":""}')
  } catch {
    $inner = if ($_.Exception.InnerException) { $_.Exception.InnerException } else { $_.Exception }
    $out.WriteLine((@{ available = $false; reason = [string]$inner.Message } | ConvertTo-Json -Compress))
  }
  $out.Flush()
  exit 0
}

$in = New-Object System.IO.StreamReader ([Console]::OpenStandardInput()), $utf8
$out = New-Object System.IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
while ($null -ne ($line = $in.ReadLine())) {
  if (-not $line.Trim()) { continue }
  $id = $null
  try {
    $job = $line | ConvertFrom-Json
    $id = $job.id
    if (-not $job.input -or -not $job.output) { throw 'Missing input or output path.' }
    $quality = [double]$job.quality
    if ($quality -lt 0 -or $quality -gt 1) { throw 'Quality must be between 0 and 1.' }
    # Reading through .NET and a memory stream avoids StorageFile (no broker, works the same for packaged and unpackaged apps).
    $bytes = [System.IO.File]::ReadAllBytes([string]$job.input)
    $source = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    $writer = New-Object Windows.Storage.Streams.DataWriter $source
    $writer.WriteBytes($bytes)
    Wait-Operation ($writer.StoreAsync()) ([uint32]) | Out-Null
    $writer.DetachStream() | Out-Null
    $source.Seek(0)
    $decoder = Wait-Operation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($source)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Wait-Operation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $target = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    $options = New-Object Windows.Graphics.Imaging.BitmapPropertySet
    $typed = New-Object Windows.Graphics.Imaging.BitmapTypedValue ([single]$quality), ([Windows.Foundation.PropertyType]::Single)
    # PowerShell wraps WinRT values in PSObject and the set only exposes explicit interface members, so go through reflection.
    $addMethod = ([System.Collections.Generic.IDictionary[string, Windows.Graphics.Imaging.BitmapTypedValue]]).GetMethod('Add')
    $null = $addMethod.Invoke($options, @('ImageQuality', $typed.psobject.BaseObject))
    $encoder = Wait-Operation ([Windows.Graphics.Imaging.BitmapEncoder]::CreateAsync([Windows.Graphics.Imaging.BitmapEncoder]::HeifEncoderId, $target, $options)) ([Windows.Graphics.Imaging.BitmapEncoder])
    $encoder.SetSoftwareBitmap($bitmap)
    Wait-Action ($encoder.FlushAsync())
    $target.Seek(0)
    $size = [uint32]$target.Size
    $reader = New-Object Windows.Storage.Streams.DataReader $target
    Wait-Operation ($reader.LoadAsync($size)) ([uint32]) | Out-Null
    $result = New-Object byte[] $size
    $reader.ReadBytes($result)
    [System.IO.File]::WriteAllBytes([string]$job.output, $result)
    Write-Result $out $id $true ''
  } catch {
    $inner = if ($_.Exception.InnerException) { $_.Exception.InnerException } else { $_.Exception }
    Write-Result $out $id $false ([string]$inner.Message)
  }
}
