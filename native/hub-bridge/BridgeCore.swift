import Foundation
import CryptoKit
import Security

let bridgePort: UInt16 = 9417
let bridgeVersion = "0.1.0"
let bridgeFileLimit = 8 * 1024 * 1024
let bridgeExtensions = Set(["pdf","txt","md","csv","json","xml","dcm","dicom","zip","png","jpg","jpeg","webp"])

func randomSecret() -> String {
    var bytes = [UInt8](repeating: 0, count: 32)
    guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { fatalError("Secure randomness unavailable") }
    return Data(bytes).base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
}
func validOrigin(_ value: String) -> Bool {
    guard let url = URLComponents(string: value), url.user == nil, url.password == nil, url.path.isEmpty, url.query == nil, url.fragment == nil, let host = url.host, !host.isEmpty else { return false }
    return url.scheme == "https" || (url.scheme == "http" && ["127.0.0.1", "localhost", "[::1]", "::1"].contains(host))
}
struct BridgeRequest {
    var method: String
    var path: String
    var headers: [String:String]
    var body: Data
    static func parse(_ data: Data) throws -> BridgeRequest? {
        guard data.count <= 20_000 else { throw BridgeFailure.invalid }
        guard let boundary = data.range(of: Data("\r\n\r\n".utf8)) else { return nil }
        guard boundary.lowerBound < 16_384, let headerText = String(data: data[..<boundary.lowerBound], encoding: .utf8) else { throw BridgeFailure.invalid }
        let lines = headerText.components(separatedBy: "\r\n")
        let first = lines[0].components(separatedBy: " ")
        guard first.count == 3, first[2] == "HTTP/1.1", ["GET","POST","OPTIONS"].contains(first[0]) else { throw BridgeFailure.invalid }
        var headers = [String:String]()
        for line in lines.dropFirst() {
            guard let colon = line.firstIndex(of: ":") else { throw BridgeFailure.invalid }
            let key = line[..<colon].lowercased()
            let value = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
            guard !key.isEmpty, headers[key] == nil, !value.contains("\n"), !value.contains("\r") else { throw BridgeFailure.invalid }
            headers[key] = value
        }
        guard ["127.0.0.1:9417","localhost:9417","[::1]:9417"].contains(headers["host"] ?? ""), headers["transfer-encoding"] == nil else { throw BridgeFailure.invalid }
        let count = Int(headers["content-length"] ?? "0")
        guard let count, count >= 0, count <= 4096 else { throw BridgeFailure.invalid }
        let body = data[boundary.upperBound...]
        if body.count < count { return nil }
        guard body.count == count else { throw BridgeFailure.invalid }
        return BridgeRequest(method: first[0], path: first[1], headers: headers, body: Data(body))
    }
}
enum BridgeFailure: Error { case invalid, file }
func filePayload(_ url: URL) throws -> [String:Any] {
    guard bridgeExtensions.contains(url.pathExtension.lowercased()), url.lastPathComponent.count <= 240 else { throw BridgeFailure.file }
    let values = try url.resourceValues(forKeys: [.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
    guard values.isRegularFile == true, values.isSymbolicLink != true, let count = values.fileSize, count > 0, count <= bridgeFileLimit else { throw BridgeFailure.file }
    let bytes = try Data(contentsOf: url, options: [])
    guard bytes.count == count else { throw BridgeFailure.file }
    var file: [String:Any] = ["name":url.lastPathComponent,"bytes":bytes.count,"sha256":SHA256.hash(data:bytes).map { String(format:"%02x",$0) }.joined(),"binary":bytes.base64EncodedString()]
    if bytes.count <= 2 * 1024 * 1024, ["txt","md","csv","json","xml"].contains(url.pathExtension.lowercased()), let text = String(data: bytes, encoding: .utf8), Data(text.utf8) == bytes { file["text"] = text }
    return file
}
func bridgeResponse(_ status:Int,_ body:[String:Any],_ origin:String? = nil) -> Data {
    let data = (try? JSONSerialization.data(withJSONObject:body)) ?? Data("{}".utf8)
    var header = "HTTP/1.1 \(status) \(status == 200 ? "OK" : "Error")\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\nContent-Length: \(data.count)\r\n"
    if let origin, validOrigin(origin) { header += "Access-Control-Allow-Origin: \(origin)\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type, Authorization\r\nAccess-Control-Allow-Private-Network: true\r\n" }
    header += "\r\n"
    return Data(header.utf8) + data
}
func bridgeSelfTest() throws {
    precondition(validOrigin("http://127.0.0.1:3207"))
    precondition(validOrigin("https://hub.example.org"))
    for bad in ["http://outside.example", "https://hub.example.org/path", "https://user@hub.example.org", "null", "file:///tmp"] { precondition(!validOrigin(bad)) }
    let valid = Data("GET /status HTTP/1.1\r\nHost: 127.0.0.1:9417\r\nOrigin: http://127.0.0.1:3207\r\n\r\n".utf8)
    let response = bridgeResponse(200,["result":"Проба"],"http://127.0.0.1:3207")
    let separator = response.range(of:Data("\r\n\r\n".utf8))!
    let responseBody = Data(response[separator.upperBound...])
    let decoded = try JSONSerialization.jsonObject(with:responseBody) as! [String:String]
    precondition(decoded["result"] == "Проба")
    precondition(String(data:response[..<separator.lowerBound],encoding:.utf8)!.contains("Content-Length: \(responseBody.count)"))
    let parsed = try BridgeRequest.parse(valid)
    precondition(parsed?.path == "/status")
    for header in ["Host: attacker.invalid", "Host: 127.0.0.1:9417\r\nHost: localhost:9417", "Host: 127.0.0.1:9417\r\nTransfer-Encoding: chunked", "Host: 127.0.0.1:9417\r\nContent-Length: 9000"] {
        var rejected = false
        do { _ = try BridgeRequest.parse(Data("GET /status HTTP/1.1\r\n\(header)\r\n\r\n".utf8)) } catch { rejected = true }
        precondition(rejected)
    }
    let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: directory) }
    let file = directory.appendingPathComponent("synthetic-bridge-qa.txt")
    try Data("Synthetic QA only. Not patient data.\n".utf8).write(to: file)
    let payload = try filePayload(file)
    precondition(payload["text"] as? String == "Synthetic QA only. Not patient data.\n")
    precondition((payload["sha256"] as? String)?.count == 64)
    precondition(randomSecret().count == 43)
    print("Hub bridge: origin, HTTP boundary, original bytes and secure secret checks passed")
}
