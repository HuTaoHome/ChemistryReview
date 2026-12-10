param([string]$Site = 'https://chem-review-hh57.pages.dev')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$webRoot = Join-Path $projectRoot 'app/src/main/assets/web'
New-Item -ItemType Directory -Force $webRoot, "$webRoot/assets", "$webRoot/offline" | Out-Null
$html = (Invoke-WebRequest "$Site/" -TimeoutSec 40).Content
$jsPath = [regex]::Match($html, 'src="(/assets/[^"]+\.js)"').Groups[1].Value
$cssPath = [regex]::Match($html, 'href="(/assets/[^"]+\.css)"').Groups[1].Value
if (!$jsPath -or !$cssPath) { throw 'Cannot locate the website entry assets.' }
Invoke-WebRequest "$Site$jsPath" -OutFile "$webRoot$jsPath" -TimeoutSec 60
Invoke-WebRequest "$Site$cssPath" -OutFile "$webRoot$cssPath" -TimeoutSec 60
$js = Get-Content "$webRoot$jsPath" -Raw
$original = 'function tl(){return vo||(vo=Promise.resolve(y3)),vo}'
$replacement = 'function tl(){return vo||(vo=Promise.resolve(window.ChemData.createProvider(y3,Zm))),vo}'
if (!$js.Contains($original)) { throw 'Website data adapter changed: review the provider hook before updating.' }
[IO.File]::WriteAllText("$webRoot$jsPath", $js.Replace($original, $replacement))
$css = Get-Content "$webRoot$cssPath" -Raw
$fontPaths = [regex]::Matches($css, '/assets/[^)\s"'']+\.(?:woff2|woff|ttf)') | ForEach-Object Value | Sort-Object -Unique
$fontPaths | ForEach-Object -Parallel {
    $target = "$using:webRoot$_"
    if (!(Test-Path $target)) {
        for ($attempt=1; $attempt -le 4; $attempt++) {
            try { Invoke-WebRequest "$using:Site$_" -OutFile $target -TimeoutSec 40 -ErrorAction Stop; break }
            catch { if ($attempt -eq 4) { throw }; Start-Sleep -Seconds 2 }
        }
    }
} -ThrottleLimit 4
# Keep the original author attribution and UI. Remove analytics for the bundled app.
$html = [regex]::Replace($html, '(?s)<!-- Cloudflare Web Analytics -->.*?<!-- End Cloudflare Web Analytics -->', '')
$html = [regex]::Replace($html, '<script\b[^>]*src="/(?:api-data|api-shim|notice)\.js"[^>]*>\s*</script>', '')
$html = $html.Replace('<script type="module"', '<script src="/offline/provider.js"></script><script type="module"')
[IO.File]::WriteAllText("$webRoot/index.html", $html)
& node (Join-Path $PSScriptRoot 'customize-web.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Website customization failed.' }
Write-Output "Website UI ready: $($fontPaths.Count) font files. The app downloads the question bank on first use."
