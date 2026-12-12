import Foundation
import Darwin

// Small universal macOS launcher; both architectures run the same C# app.
#if arch(arm64)
let architecture = "osx-arm64"
#else
let architecture = "osx-x64"
#endif
let program = Bundle.main.bundleURL.appendingPathComponent("Contents/Resources/" + architecture + "/OpusHubBridge").path
let arguments = [program] + Array(CommandLine.arguments.dropFirst())
let pointers = arguments.map { strdup($0) } + [nil]
defer { pointers.forEach { if let pointer = $0 { free(pointer) } } }
execv(program, pointers)
fputs("Opus Hub Bridge could not start.\n", stderr)
exit(1)
