using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Opus.Hub;

public sealed record TransferRequest(string Family, string Model, string? CaseId);
public sealed record OriginalFile(string Name, long Bytes, string Sha256, string Binary, [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Text);
public sealed record ConnectionView(string Code, string? Origin, bool Busy);

/// Same loopback protocol and implementation on Windows and macOS. UI callbacks
/// are supplied by the common desktop app; the web caller can never supply paths.
public sealed class BridgeServer : IAsyncDisposable
{
    public const int ProtocolVersion = 1;
    public const string AppVersion = "0.2.0";
    public const int FileLimit = 8 * 1024 * 1024;
    public const int SessionSeconds = 900;
    readonly int port;
    readonly Func<string, CancellationToken, Task<bool>> confirm;
    readonly Func<TransferRequest, CancellationToken, Task<string?>> choose;
    readonly object state = new();
    readonly SemaphoreSlim operation = new(1, 1);
    readonly Queue<DateTimeOffset> failures = new();
    readonly TimeProvider clock;
    readonly HashSet<string> extensions = new(StringComparer.OrdinalIgnoreCase) { ".pdf", ".txt", ".md", ".csv", ".json", ".xml", ".dcm", ".dicom", ".zip", ".png", ".jpg", ".jpeg", ".webp" };
    string code = NewCode();
    DateTimeOffset codeExpires;
    string? token, origin;
    DateTimeOffset expires;
    CancellationTokenSource? active;
    WebApplication? app;
    public event Action<ConnectionView>? Changed;
    public string PairingCode { get { lock (state) return code; } }
    public BridgeServer(Func<string, CancellationToken, Task<bool>> confirm, Func<TransferRequest, CancellationToken, Task<string?>> choose, int port = 9417, TimeProvider? clock = null)
    {
        this.confirm = confirm; this.choose = choose; this.port = port; this.clock = clock ?? TimeProvider.System;
        codeExpires = this.clock.GetUtcNow().AddMinutes(5);
    }
    static string NewCode() => RandomNumberGenerator.GetInt32(100_000_000).ToString("D8");
    static string NewToken() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    void Notify() { ConnectionView view; lock (state) view = new(origin is null ? code : "", origin, active is not null); Changed?.Invoke(view); }
    public void Disconnect()
    {
        lock (state) { token = origin = null; expires = default; code = NewCode(); codeExpires = clock.GetUtcNow().AddMinutes(5); active?.Cancel(); }
        Notify();
    }
    public async Task StartAsync(CancellationToken cancellation = default)
    {
        var builder = WebApplication.CreateSlimBuilder(new WebApplicationOptions { Args = [], EnvironmentName = "Production", ContentRootPath = AppContext.BaseDirectory });
        builder.Configuration.Sources.Clear(); builder.Logging.ClearProviders();
        builder.WebHost.ConfigureKestrel(server => {
            server.AddServerHeader = false; server.Listen(IPAddress.Loopback, port);
            server.Limits.MaxRequestBodySize = 4096; server.Limits.MaxConcurrentConnections = 8;
            server.Limits.RequestHeadersTimeout = TimeSpan.FromSeconds(5); server.Limits.KeepAliveTimeout = TimeSpan.FromSeconds(15);
        });
        app = builder.Build(); app.Run(HandleAsync); await app.StartAsync(cancellation);
    }
    public static bool ValidOrigin(string value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0) return false;
        if (uri.GetLeftPart(UriPartial.Authority) != value) return false;
        return uri.Scheme == "https" || uri.Scheme == "http" && (uri.Host == "localhost" || uri.Host == "127.0.0.1" || uri.Host == "[::1]");
    }
    async Task Reply(HttpContext ctx, int status, object payload)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(payload, JsonOptions);
        ctx.Response.StatusCode = status; ctx.Response.ContentType = "application/json"; ctx.Response.ContentLength = bytes.Length;
        await ctx.Response.Body.WriteAsync(bytes, ctx.RequestAborted);
    }
    static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { DefaultIgnoreCondition = JsonIgnoreCondition.Never };
    async Task<JsonDocument> Body(HttpContext ctx)
    {
        if (ctx.Request.ContentType is null || !ctx.Request.ContentType.StartsWith("application/json", StringComparison.OrdinalIgnoreCase)) throw new JsonException();
        using var buffer = new MemoryStream(); var part = new byte[1024];
        while (true) { var size = await ctx.Request.Body.ReadAsync(part, ctx.RequestAborted); if (size == 0) break; if (buffer.Length + size > 4096) throw new JsonException(); buffer.Write(part, 0, size); }
        return JsonDocument.Parse(buffer.ToArray(), new JsonDocumentOptions { MaxDepth = 4 });
    }
    static string? Field(JsonElement value, string name) => value.TryGetProperty(name, out var item) && item.ValueKind == JsonValueKind.String ? item.GetString() : null;
    static bool ExactFields(JsonElement value, params string[] names) => value.ValueKind == JsonValueKind.Object && value.EnumerateObject().All(p => names.Contains(p.Name)) && value.EnumerateObject().Select(p => p.Name).Distinct().Count() == value.EnumerateObject().Count();
    bool Authorized(HttpContext ctx, string candidateOrigin, out string currentToken)
    {
        lock (state) {
            currentToken = token ?? "";
            var supplied = ctx.Request.Headers.Authorization.ToString();
            var expected = "Bearer " + currentToken;
            return token is not null && origin == candidateOrigin && clock.GetUtcNow() < expires && supplied.Length == expected.Length && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(supplied), Encoding.UTF8.GetBytes(expected));
        }
    }
    async Task HandleAsync(HttpContext ctx)
    {
        ctx.Response.Headers.CacheControl = "no-store"; ctx.Response.Headers.XContentTypeOptions = "nosniff";
        try {
            var host = ctx.Request.Host.Value;
            if (host != $"127.0.0.1:{port}" && host != $"localhost:{port}" && host != $"[::1]:{port}") { await Reply(ctx, 403, new { error = "invalid_host" }); return; }
            var candidate = ctx.Request.Headers.Origin.ToString();
            if (!ValidOrigin(candidate)) { await Reply(ctx, 403, new { error = "origin_required" }); return; }
            ctx.Response.Headers.AccessControlAllowOrigin = candidate; ctx.Response.Headers.Vary = "Origin";
            ctx.Response.Headers.AccessControlAllowMethods = "GET, POST, OPTIONS"; ctx.Response.Headers.AccessControlAllowHeaders = "Content-Type, Authorization";
            ctx.Response.Headers["Access-Control-Allow-Private-Network"] = "true";
            var path = ctx.Request.Path.Value;
            if (path is not ("/status" or "/pair" or "/pick" or "/cancel" or "/disconnect")) { await Reply(ctx, 404, new { error = "unknown_route" }); return; }
            if (ctx.Request.Method == "OPTIONS") { await Reply(ctx, 200, new { }); return; }
            if (path == "/status" && ctx.Request.Method == "GET") { await Reply(ctx, 200, new { app = "opus-hub-bridge", version = AppVersion, protocolVersion = ProtocolVersion, capabilities = new[] { "file-export", "cancel", "disconnect" }, fileLimit = FileLimit }); return; }
            if (ctx.Request.Method != "POST") { await Reply(ctx, 405, new { error = "invalid_method" }); return; }
            using var document = await Body(ctx); var input = document.RootElement;
            if (path == "/pair") { await PairAsync(ctx, input, candidate); return; }
            if (!Authorized(ctx, candidate, out var capturedToken)) { await Reply(ctx, 403, new { error = "pair_again" }); return; }
            if (path == "/disconnect") { Disconnect(); await Reply(ctx, 200, new { disconnected = true }); return; }
            if (path == "/cancel") { lock (state) active?.Cancel(); await Reply(ctx, 200, new { cancelled = true }); return; }
            var family = Field(input, "family"); var model = Field(input, "model"); var caseId = Field(input, "caseId");
            if (!ExactFields(input, "family", "model", "caseId") || !input.TryGetProperty("caseId", out var caseElement) || caseElement.ValueKind is not (JsonValueKind.String or JsonValueKind.Null) || family is not ("ecg" or "spirometry" or "glucose" or "video" or "archive") || string.IsNullOrWhiteSpace(model) || model.Length > 200 || model.Any(char.IsControl) || caseId is not null && !Regex.IsMatch(caseId, "^[A-Za-z0-9_-]{1,200}$")) { await Reply(ctx, 400, new { error = "invalid_request" }); return; }
            if (!await operation.WaitAsync(0, ctx.RequestAborted)) { await Reply(ctx, 429, new { error = "busy" }); return; }
            try {
                using var lifetime = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted); lifetime.CancelAfter(TimeSpan.FromMinutes(2));
                lock (state) active = lifetime; Notify();
                var target = new TransferRequest(family, model, caseId); var selectedPath = await choose(target, lifetime.Token);
                if (selectedPath is null) { await Reply(ctx, 409, new { error = "cancelled" }); return; }
                var file = await ReadFileAsync(selectedPath, lifetime.Token);
                if (!Authorized(ctx, candidate, out var latest) || latest != capturedToken) { await Reply(ctx, 403, new { error = "pair_again" }); return; }
                lock (state) expires = clock.GetUtcNow().AddSeconds(SessionSeconds);
                await Reply(ctx, 200, new { version = 1, id = Guid.NewGuid().ToString(), caseId, family, model, createdAt = clock.GetUtcNow().ToString("O"), file });
            } finally { lock (state) active = null; operation.Release(); Notify(); }
        } catch (OperationCanceledException) { if (!ctx.RequestAborted.IsCancellationRequested) await Reply(ctx, 409, new { error = "cancelled" }); }
        catch (JsonException) { await Reply(ctx, 400, new { error = "invalid_request" }); }
        catch (BadHttpRequestException) { if (!ctx.Response.HasStarted) await Reply(ctx, 413, new { error = "invalid_request" }); }
        catch { if (!ctx.Response.HasStarted && !ctx.RequestAborted.IsCancellationRequested) await Reply(ctx, 400, new { error = "unsupported_or_large_file" }); }
    }
    async Task PairAsync(HttpContext ctx, JsonElement input, string candidate)
    {
        var supplied = Field(input, "code");
        lock (state) {
            while (failures.TryPeek(out var failed) && clock.GetUtcNow() - failed > TimeSpan.FromMinutes(1)) failures.Dequeue();
        }
        bool throttled, matches;
        lock (state) { throttled = failures.Count >= 5; matches = ExactFields(input, "code") && supplied == code && clock.GetUtcNow() < codeExpires; if (!matches && !throttled) failures.Enqueue(clock.GetUtcNow()); }
        if (throttled) { await Reply(ctx, 429, new { error = "busy" }); return; }
        if (!matches) { await Reply(ctx, 403, new { error = "pairing_failed" }); return; }
        if (!await operation.WaitAsync(0, ctx.RequestAborted)) { await Reply(ctx, 429, new { error = "busy" }); return; }
        try {
            using var lifetime = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted); lifetime.CancelAfter(TimeSpan.FromMinutes(2));
            lock (state) active = lifetime; Notify();
            if (!await confirm(candidate, lifetime.Token)) { await Reply(ctx, 403, new { error = "pairing_declined" }); return; }
            string granted;
            lock (state) {
                if (supplied != code || clock.GetUtcNow() >= codeExpires) throw new OperationCanceledException();
                granted = token = NewToken(); origin = candidate; expires = clock.GetUtcNow().AddSeconds(SessionSeconds); code = NewCode(); codeExpires = clock.GetUtcNow().AddMinutes(5);
            }
            await Reply(ctx, 200, new { token = granted, expiresIn = SessionSeconds, version = AppVersion, protocolVersion = ProtocolVersion, capabilities = new[] { "file-export", "cancel", "disconnect" } });
        } finally { lock (state) active = null; operation.Release(); Notify(); }
    }
    public async Task<OriginalFile> ReadFileAsync(string path, CancellationToken cancellation = default)
    {
        var info = new FileInfo(path);
        if (!extensions.Contains(info.Extension) || info.Name.Length > 240 || info.Name.Any(char.IsControl) || info.LinkTarget is not null || info.Length is <= 0 or > FileLimit) throw new IOException();
        await using var stream = new FileStream(path, new FileStreamOptions { Access = FileAccess.Read, Mode = FileMode.Open, Share = FileShare.Read, Options = FileOptions.Asynchronous | FileOptions.SequentialScan });
        if (stream.Length is <= 0 or > FileLimit) throw new IOException();
        using var output = new MemoryStream(); var part = new byte[65536];
        while (true) { var size = await stream.ReadAsync(part, cancellation); if (size == 0) break; if (output.Length + size > FileLimit) throw new IOException(); output.Write(part, 0, size); }
        var bytes = output.ToArray(); if (bytes.Length != stream.Length || bytes.Length > FileLimit) throw new IOException();
        string? text = null;
        if (bytes.Length <= 2 * 1024 * 1024 && new[] { ".txt", ".md", ".csv", ".json", ".xml" }.Contains(info.Extension.ToLowerInvariant())) { try { text = new UTF8Encoding(false, true).GetString(bytes); } catch (DecoderFallbackException) { } }
        return new(info.Name, bytes.Length, Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(), Convert.ToBase64String(bytes), text);
    }
    public async ValueTask DisposeAsync() { Disconnect(); if (app is not null) { await app.StopAsync(); await app.DisposeAsync(); } operation.Dispose(); }
}
