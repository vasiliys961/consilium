using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Opus.Hub;

static void Check(bool value, string name) { if (!value) throw new Exception(name); }
static async Task<JsonElement> Json(HttpResponseMessage response) { var bytes = await response.Content.ReadAsByteArrayAsync(); Check(bytes.Length == response.Content.Headers.ContentLength, "HTTP body size"); return JsonDocument.Parse(bytes).RootElement.Clone(); }
var folder = Path.Combine(Path.GetTempPath(), "opus-hub-test-" + Guid.NewGuid()); Directory.CreateDirectory(folder);
try {
    var file = Path.Combine(folder, "synthetic.txt"); var bytes = Encoding.UTF8.GetBytes("\uFEFFSynthetic QA. Not patient data.\n"); await File.WriteAllBytesAsync(file, bytes);
    var clock = new TestClock(); int confirmations = 0, selections = 0;
    Func<TransferRequest, CancellationToken, Task<string?>> select = (target, ct) => { Check(target.Model == "Synthetic QA model", "model retained"); selections++; return Task.FromResult<string?>(file); };
    await using var server = new BridgeServer((site, ct) => { Check(site == "http://127.0.0.1:3207", "exact origin approval"); confirmations++; return Task.FromResult(true); }, (target, ct) => select(target, ct), 19417, clock);
    await server.StartAsync();
    using var client = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:19417"), Timeout = TimeSpan.FromSeconds(10) }; client.DefaultRequestHeaders.Add("Origin", "http://127.0.0.1:3207");
    var info = await Json(await client.GetAsync("/status")); Check(info.GetProperty("protocolVersion").GetInt32() == 1, "protocol handshake"); Check(!info.TryGetProperty("code", out _), "code not exposed");
    Check((await client.PostAsJsonAsync("/pair", new { code = "invalid" })).StatusCode == HttpStatusCode.Forbidden && confirmations == 0, "bad code never opens approval");
    var originalCode = server.PairingCode; Check(originalCode.Length == 8 && originalCode.All(char.IsAsciiDigit), "short pairing code");
    var paired = await Json(await client.PostAsJsonAsync("/pair", new { code = originalCode })); var token = paired.GetProperty("token").GetString()!;
    Check(token.Length == 43 && confirmations == 1 && paired.GetProperty("expiresIn").GetInt32() == 900, "approved temporary session");
    Check((await client.PostAsJsonAsync("/pair", new { code = originalCode })).StatusCode == HttpStatusCode.Forbidden, "one-use code");
    client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    var target = new { family = "spirometry", model = "Synthetic QA model", caseId = "source-case-a" };
    var response = await Json(await client.PostAsJsonAsync("/pick", target)); var result = response.GetProperty("file");
    Check(response.GetProperty("caseId").GetString() == target.caseId && response.GetProperty("model").GetString() == target.model, "captured case and model");
    Check(Convert.FromBase64String(result.GetProperty("binary").GetString()!).SequenceEqual(bytes), "exact original bytes");
    Check(result.GetProperty("sha256").GetString() == Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(), "original hash");
    Check(result.GetProperty("text").GetString() == Encoding.UTF8.GetString(bytes), "UTF8 BOM preserved");
    var independent = await Json(await client.PostAsJsonAsync("/pick", new { family = "spirometry", model = "Synthetic QA model", caseId = (string?)null }));
    Check(independent.GetProperty("caseId").ValueKind == JsonValueKind.Null, "standalone null case");
    var previousSelections = selections;
    Check((await client.PostAsJsonAsync("/pick", new { family = "spirometry", model = "Synthetic QA model", caseId = "source-case-a", path = file })).StatusCode == HttpStatusCode.BadRequest && selections == previousSelections, "web cannot choose a path");
    using (var foreign = new HttpRequestMessage(HttpMethod.Post, "/pick") { Content = JsonContent.Create(target) }) {
        foreign.Headers.Add("Origin", "https://unrelated.invalid"); Check((await client.SendAsync(foreign)).StatusCode == HttpStatusCode.Forbidden, "session cannot move to another origin");
    }
    using (var hostile = new HttpRequestMessage(HttpMethod.Get, "/status")) { hostile.Headers.Host = "unrelated.invalid:19417"; Check((await client.SendAsync(hostile)).StatusCode == HttpStatusCode.Forbidden, "host guard"); }
    Check((await client.PostAsync("/pair", new StringContent("{\"code\":\"" + new string('x', 5000) + "\"}", Encoding.UTF8, "application/json"))).StatusCode is HttpStatusCode.RequestEntityTooLarge or HttpStatusCode.BadRequest, "bounded request");
    var pending = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    select = async (_, ct) => { pending.SetResult(); await Task.Delay(TimeSpan.FromMinutes(1), ct); return file; };
    var inFlight = client.PostAsJsonAsync("/pick", target); await pending.Task;
    await client.PostAsJsonAsync("/disconnect", new { });
    Check((await inFlight).StatusCode == HttpStatusCode.Conflict, "revocation cancels selection");
    Check((await client.PostAsJsonAsync("/pick", target)).StatusCode == HttpStatusCode.Forbidden, "old token revoked");
    select = (_, ct) => Task.FromResult<string?>(file);
    var again = await Json(await client.PostAsJsonAsync("/pair", new { code = server.PairingCode })); client.DefaultRequestHeaders.Authorization = new("Bearer", again.GetProperty("token").GetString());
    clock.Advance(TimeSpan.FromSeconds(901)); Check((await client.PostAsJsonAsync("/pick", target)).StatusCode == HttpStatusCode.Forbidden, "session expires");
    foreach (var invalid in new[] { "file:///tmp", "null", "https://example.org/path", "https://user@example.org", "http://unrelated.invalid" }) Check(!BridgeServer.ValidOrigin(invalid), "invalid origin format");
    var large = Path.Combine(folder, "large.txt"); await File.WriteAllBytesAsync(large, new byte[BridgeServer.FileLimit + 1]);
    try { await server.ReadFileAsync(large); throw new Exception("oversize accepted"); } catch (IOException) { }
    Console.WriteLine("Universal bridge: real HTTP, short pairing, consent, original bytes/BOM/hash, standalone, origin/host, path rejection, body limit, revoke/cancel and expiration passed.");
} finally { Directory.Delete(folder, true); }

sealed class TestClock : TimeProvider
{
    DateTimeOffset now = DateTimeOffset.Parse("2026-12-03T10:00:00Z");
    public override DateTimeOffset GetUtcNow() => now;
    public void Advance(TimeSpan span) => now += span;
}
