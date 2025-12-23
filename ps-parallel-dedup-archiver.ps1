#Requires -Version 7.0
<#
.SYNOPSIS
    通用高性能目录版本归档工具
#>

param(
    [Parameter(Mandatory=$true, Position=0)]
    [ValidateScript({Test-Path $_ -PathType Container})]
    [string]$SrcDir,
    
    [Parameter(Mandatory=$true, Position=1)]
    [string]$Version,
    
    [string]$ArchiveRoot = ".\ArchiveRepo",
    
    [int]$ChunkSize = 4MB,
    
    [int]$MaxThreads = [Environment]::ProcessorCount
)

# 设置严格模式
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# 路径标准化
$SrcDir = Convert-Path $SrcDir
if (-not (Test-Path $ArchiveRoot)) { $null = New-Item -ItemType Directory -Path $ArchiveRoot -Force }
$ArchiveRoot = Convert-Path $ArchiveRoot

# 性能优化配置
$ProgressPreference = 'SilentlyContinue'
[System.GC]::Collect()

# 初始化目录
$ChunksDir = Join-Path $ArchiveRoot "chunks"
$ManifestDir = Join-Path $ArchiveRoot "manifests"
$null = New-Item -ItemType Directory -Path $ChunksDir, $ManifestDir -Force

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "               通用文件归档工具" -ForegroundColor Cyan
Write-Host "=========================================="
Write-Host "[配置] 源目录: $SrcDir"
Write-Host "[配置] 仓库目录: $ArchiveRoot"
Write-Host "[配置] 版本号: $Version"
Write-Host "[配置] 线程数: $MaxThreads"
Write-Host "------------------------------------------"

# 1. 扫描文件
Write-Host "[1/4] 正在扫描源目录..." -ForegroundColor Green
$files = [System.IO.Directory]::GetFiles($SrcDir, "*", [System.IO.SearchOption]::AllDirectories)
Write-Host "      发现 $($files.Count) 个文件" -ForegroundColor Gray

# 2. 初始化共享状态
$syncHash = [hashtable]::Synchronized(@{
    FileChunks = @{}
    CompletedFiles = 0
    TotalFiles = $files.Count
    ChunkStore = @{}
    SkippedBytes = [long]0 
    TotalBytes = [long]0   
})

Write-Host "[2/4] 开始并行分块与哈希计算..." -ForegroundColor Green
$startTime = Get-Date

# 3. 并行处理
$results = $files | ForEach-Object -Parallel {
    $FilePath = $_
    $SrcDir = $using:SrcDir
    $ChunkSize = $using:ChunkSize
    $ChunksDir = $using:ChunksDir
    $SyncHash = $using:syncHash
    
    try {
        $relPath = [System.IO.Path]::GetRelativePath($SrcDir, $FilePath)
        $chunks = @()
        $fileSize = (Get-Item $FilePath).Length
        
        # 统计总大小 (使用 [void] 防止输出)
        [void][System.Threading.Interlocked]::Add([ref]$SyncHash.TotalBytes, $fileSize)

        $fileStream = [System.IO.File]::OpenRead($FilePath)
        try {
            $buffer = New-Object byte[] $ChunkSize
            
            while ($true) {
                $bytesRead = $fileStream.Read($buffer, 0, $ChunkSize)
                if ($bytesRead -eq 0) { break }
                
                $chunkData = New-Object byte[] $bytesRead
                [Array]::Copy($buffer, 0, $chunkData, 0, $bytesRead)
                
                # 计算哈希
                $sha256 = [System.Security.Cryptography.SHA256]::Create()
                $hashBytes = $sha256.ComputeHash($chunkData)
                $hash = [System.BitConverter]::ToString($hashBytes).Replace("-", "").ToLower()
                $sha256.Dispose()
                
                $chunks += @{
                    chunk = $hash
                    size = $bytesRead
                }
                
                # --- 核心修复开始：并发写入安全处理 ---
                $subDir = $hash.Substring(0, 2)
                $chunkDir = Join-Path $ChunksDir $subDir
                $chunkPath = Join-Path $chunkDir $hash
                
                # 预先检查目录是否存在 (目录创建是线程安全的)
                if (-not (Test-Path $chunkDir)) {
                    $null = New-Item -ItemType Directory -Path $chunkDir -Force
                }

                # 尝试原子性写入
                if (-not (Test-Path $chunkPath)) {
                    try {
                        # FileMode.CreateNew: 如果文件不存在则创建；如果存在则抛出 IOException
                        # 这是一个原子操作，完美解决并发竞争
                        $fs = [System.IO.File]::Open($chunkPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
                        $fs.Write($chunkData, 0, $bytesRead)
                        $fs.Dispose()
                    }
                    catch [System.IO.IOException] {
                        # 捕获 "文件已存在" 异常
                        # 说明在 Test-Path 和 Open 之间，另一个线程抢先写入了
                        # 这不算错误，视为去重成功
                        [void][System.Threading.Interlocked]::Add([ref]$SyncHash.SkippedBytes, $bytesRead)
                    }
                    catch {
                        # 其他 IO 错误（如磁盘满）则抛出
                        throw $_
                    }
                } else {
                    # 文件原本就存在，去重
                    [void][System.Threading.Interlocked]::Add([ref]$SyncHash.SkippedBytes, $bytesRead)
                }
                # --- 核心修复结束 ---
                
                if (-not $SyncHash.ChunkStore.ContainsKey($hash)) {
                    $SyncHash.ChunkStore[$hash] = $bytesRead
                }
            }
        }
        finally {
            $fileStream.Close()
        }
        
        $SyncHash.FileChunks[$relPath] = $chunks
        
        $completed = [System.Threading.Interlocked]::Increment([ref]$SyncHash.CompletedFiles)
        if ($completed % 50 -eq 0 -or $completed -eq $SyncHash.TotalFiles) {
            Write-Host "      [*] 进度: $completed/$($SyncHash.TotalFiles)" -ForegroundColor Yellow
        }
        
        return @{ File = $FilePath; Success = $true }
    }
    catch {
        Write-Error "Processing $FilePath failed: $_"
        return @{ File = $FilePath; Success = $false; Error = $_ }
    }
} -ThrottleLimit $MaxThreads

$processingTime = (Get-Date) - $startTime

# 4. 检查结果
$failedFiles = @($results | Where-Object { -not $_.Success })
if ($failedFiles.Count -gt 0) {
    Write-Warning "警告: 有 $($failedFiles.Count) 个文件处理失败"
    $failedFiles | ForEach-Object { Write-Warning "  - $($_.File): $($_.Error)" }
}

# 5. 生成清单
Write-Host "[3/4] 生成版本清单..." -ForegroundColor Green
$manifest = [ordered]@{
    version = $Version
    timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    files = [ordered]@{}
    stats = @{
        total_files = $syncHash.FileChunks.Count
        unique_chunks = $syncHash.ChunkStore.Count
        dedup_bytes = $syncHash.SkippedBytes
    }
}

$syncHash.FileChunks.Keys | Sort-Object | ForEach-Object {
    $manifest.files[$_] = $syncHash.FileChunks[$_]
}

Add-Type -AssemblyName System.Text.Json
$jsonOptions = [System.Text.Json.JsonSerializerOptions]::new()
$jsonOptions.WriteIndented = $true
$jsonOptions.Encoder = [System.Text.Encodings.Web.JavaScriptEncoder]::UnsafeRelaxedJsonEscaping

$manifestPath = Join-Path $ManifestDir "$Version.json"
try {
    $jsonBytes = [System.Text.Json.JsonSerializer]::SerializeToUtf8Bytes($manifest, $jsonOptions)
    [System.IO.File]::WriteAllBytes($manifestPath, $jsonBytes)
    
    Write-Host "------------------------------------------" -ForegroundColor Green
    Write-Host "归档成功！" -ForegroundColor Green
    Write-Host "  总耗时: $($processingTime.TotalSeconds.ToString('F2')) 秒" -ForegroundColor Cyan
    Write-Host "------------------------------------------"
}
catch {
    Write-Error "清单保存失败: $_"
}