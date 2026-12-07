import Cocoa
import Network

final class BridgeApp: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    var codeField: NSTextField!
    var statusField: NSTextField!
    var listener: NWListener?
    var pairingCode = randomSecret()
    var sessionToken: String?
    var sessionOrigin: String?
    var sessionExpires = Date.distantPast
    var picking = false
    var pairing = false
    var failures: [Date] = []
    var connections = 0
    let ru = Locale.preferredLanguages.first?.hasPrefix("ru") == true
    func copy(_ english: String, _ russian: String) -> String { ru ? russian : english }
    func applicationDidFinishLaunching(_ notification: Notification) {
        window = NSWindow(contentRect: NSRect(x:0,y:0,width:650,height:380),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false)
        window.title = "Opus Hub · Device connection"
        let menu = NSMenu();let item = NSMenuItem();menu.addItem(item)
        let applicationMenu = NSMenu();applicationMenu.addItem(withTitle:copy("Quit Opus Hub Bridge","Закрыть Opus Hub Bridge"),action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        item.submenu = applicationMenu;NSApp.mainMenu = menu
        let title = NSTextField(labelWithString: copy("Connect a device export to Hub", "Передать экспорт прибора в Hub"))
        title.font = .boldSystemFont(ofSize: 24)
        let help = NSTextField(wrappingLabelWithString: copy("1. Copy the pairing code below.\n2. In Hub → Devices, paste it into the protected pairing field.\n3. Approve the site here.\n4. From Hub, select a device export file. Each file requires your choice.", "1. Скопируйте код ниже.\n2. В Hub → Приборы вставьте его в защищённое поле сопряжения.\n3. Подтвердите сайт в этом окне.\n4. Из Hub выберите экспорт прибора. Каждый файл выбираете вы."))
        help.font = .systemFont(ofSize: 15)
        codeField = NSTextField(wrappingLabelWithString: pairingCode)
        codeField.font = .monospacedSystemFont(ofSize: 12,weight:.regular)
        codeField.isSelectable = true
        statusField = NSTextField(wrappingLabelWithString: copy("Starting local connection…", "Запускается локальное соединение…"))
        let buttons = NSStackView(views:[NSButton(title:copy("Copy pairing code","Скопировать код"),target:self,action:#selector(copyCode)),NSButton(title:copy("Disconnect / new code","Отключить / новый код"),target:self,action:#selector(disconnect))])
        buttons.spacing = 12
        let note = NSTextField(wrappingLabelWithString: copy("This version transfers files you choose. It does not operate a medical device. No account, password, Python or Node is needed. Closing this app ends access.", "Эта версия передаёт выбранные вами файлы. Управление прибором не выполняется. Аккаунт, пароль, Python и Node не нужны. Закрытие компонента прекращает доступ."))
        note.textColor = .secondaryLabelColor
        let stack = NSStackView(views:[title,help,codeField,buttons,statusField,note]);stack.orientation = .vertical;stack.alignment = .leading;stack.spacing = 17
        stack.translatesAutoresizingMaskIntoConstraints = false;window.contentView!.addSubview(stack)
        NSLayoutConstraint.activate([stack.leadingAnchor.constraint(equalTo:window.contentView!.leadingAnchor,constant:24),stack.trailingAnchor.constraint(equalTo:window.contentView!.trailingAnchor,constant:-24),stack.topAnchor.constraint(equalTo:window.contentView!.topAnchor,constant:24)])
        window.center();window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
        do {
            let parameters = NWParameters.tcp
            parameters.requiredLocalEndpoint = .hostPort(host:"127.0.0.1",port:NWEndpoint.Port(rawValue:bridgePort)!)
            listener = try NWListener(using:parameters)
            listener?.stateUpdateHandler = { [weak self] state in
                if case .ready = state { self?.statusField.stringValue = self?.copy("Ready. Waiting for pairing in Hub.", "Готово. Ожидается сопряжение в Hub.") ?? "" }
                if case .failed = state { self?.statusField.stringValue = self?.copy("Could not start. Close another copy of this component.", "Не удалось запустить. Закройте другую копию компонента.") ?? "" }
            }
            listener?.newConnectionHandler = { [weak self] connection in self?.accept(connection) }
            listener?.start(queue:.main)
        } catch { statusField.stringValue = copy("Local connection unavailable.","Локальное соединение недоступно.") }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification:Notification) { listener?.cancel();sessionToken = nil;pairingCode = "" }
    @objc func copyCode() { NSPasteboard.general.clearContents();NSPasteboard.general.setString(pairingCode,forType:.string) }
    @objc func disconnect() {
        sessionToken = nil;sessionOrigin = nil;sessionExpires = .distantPast;pairingCode = randomSecret();codeField.stringValue = pairingCode
        statusField.stringValue = copy("Disconnected. Use the new pairing code.","Соединение прекращено. Используйте новый код.")
    }
    func accept(_ connection:NWConnection) {
        guard connections < 8 else { connection.cancel();return };connections += 1
        var finished = false
        connection.stateUpdateHandler = { [weak self] state in if case .cancelled = state, !finished { finished = true;self?.connections -= 1 } }
        connection.start(queue:.main)
        let timeout = DispatchWorkItem { connection.cancel() };DispatchQueue.main.asyncAfter(deadline:.now()+90,execute:timeout)
        func receive(_ buffer:Data) {
            connection.receive(minimumIncompleteLength:1,maximumLength:20_001) { data,_,complete,error in
                var input = buffer;if let data { input.append(data) }
                do {
                    if let request = try BridgeRequest.parse(input) { self.route(request,connection);timeout.cancel();return }
                    if complete || error != nil { connection.cancel();return }
                    receive(input)
                } catch { self.respond(connection,400,["error":"invalid_request"]);timeout.cancel() }
            }
        }
        receive(Data())
    }
    func respond(_ connection:NWConnection,_ status:Int,_ body:[String:Any],_ origin:String? = nil) {
        let packet = bridgeResponse(status,body,origin)
        connection.send(content:packet,contentContext:.finalMessage,isComplete:true,completion:.contentProcessed { error in
            if error != nil { connection.cancel();return }
            // Graceful FIN lets the peer read the full HTTP body. Immediate
            // cancellation can discard bytes already queued to the TCP stack.
            connection.receive(minimumIncompleteLength:1,maximumLength:1) { _,_,_,_ in connection.cancel() }
        })
    }
    func route(_ request:BridgeRequest,_ connection:NWConnection) {
        guard let origin = request.headers["origin"], validOrigin(origin) else { respond(connection,403,["error":"origin_required"]);return }
        guard ["/status","/pair","/pick","/disconnect"].contains(request.path) else { respond(connection,404,["error":"unknown_route"],origin);return }
        if request.method == "OPTIONS" { respond(connection,200,[:],origin);return }
        if request.method == "GET", request.path == "/status" { respond(connection,200,["app":"opus-hub-bridge","version":bridgeVersion,"fileLimit":bridgeFileLimit],origin);return }
        guard request.method == "POST", request.headers["content-type"]?.hasPrefix("application/json") == true, let input = try? JSONSerialization.jsonObject(with:request.body) as? [String:Any] else { respond(connection,400,["error":"invalid_request"],origin);return }
        if request.path == "/pair" {
            failures.removeAll { Date().timeIntervalSince($0) > 60 }
            guard failures.count < 5, !pairing, !picking else { respond(connection,429,["error":"busy"],origin);return }
            guard input["code"] as? String == pairingCode else { failures.append(Date());respond(connection,403,["error":"pairing_failed"],origin);return }
            pairing = true
            let alert = NSAlert();alert.messageText = copy("Allow this Hub to request a file?","Разрешить этому Hub запрашивать файл?")
            alert.informativeText = origin + "\n\n" + copy("Each file will still require your selection. No folders or device controls are shared.","Каждый файл вы выбираете сами. Папки и управление прибором не передаются.")
            alert.addButton(withTitle:copy("Allow","Разрешить"));alert.addButton(withTitle:copy("Cancel","Отмена"));NSApp.activate(ignoringOtherApps:true)
            alert.beginSheetModal(for:window) { answer in
                self.pairing = false
                guard answer == .alertFirstButtonReturn else { self.respond(connection,403,["error":"pairing_declined"],origin);return }
                self.sessionToken = randomSecret();self.sessionOrigin = origin;self.sessionExpires = Date().addingTimeInterval(900);self.pairingCode = randomSecret()
                self.codeField.stringValue = self.copy("Paired. Use Disconnect to get another code.","Сопряжение выполнено. Для нового кода нажмите «Отключить».")
                self.statusField.stringValue = self.copy("Connected to ","Подключено к ") + origin
                self.respond(connection,200,["token":self.sessionToken!,"expiresIn":900,"version":bridgeVersion],origin)
            };return
        }
        guard origin == sessionOrigin, Date() < sessionExpires, let token = sessionToken, request.headers["authorization"] == "Bearer " + token else { respond(connection,403,["error":"pair_again"],origin);return }
        if request.path == "/disconnect" { disconnect();respond(connection,200,["disconnected":true],origin);return }
        guard request.path == "/pick" else { respond(connection,404,["error":"unknown_route"],origin);return }
        guard !picking, !pairing else { respond(connection,429,["error":"busy"],origin);return }
        guard let family = input["family"] as? String, ["ecg","spirometry","glucose","video","archive"].contains(family), let model = input["model"] as? String, model.count <= 200, model.trimmingCharacters(in:.whitespacesAndNewlines).count > 0 else { respond(connection,400,["error":"invalid_request"],origin);return }
        let caseID = input["caseId"] as? String
        if let caseID, caseID.range(of:"^[a-zA-Z0-9_-]{1,200}$",options:.regularExpression) == nil { respond(connection,400,["error":"invalid_case"],origin);return }
        picking = true
        let panel = NSOpenPanel();panel.canChooseDirectories = false;panel.allowsMultipleSelection = false;panel.title = copy("Choose a device export","Выберите экспорт прибора")
        panel.message = model + "\n" + copy("Only the selected file will be sent to Hub.","В Hub будет передан только выбранный файл.")
        NSApp.activate(ignoringOtherApps:true)
        panel.beginSheetModal(for:window) { answer in
            self.picking = false
            guard answer == .OK, let url = panel.url else { self.respond(connection,409,["error":"cancelled"],origin);return }
            guard self.sessionToken == token, self.sessionOrigin == origin, Date() < self.sessionExpires else { self.respond(connection,403,["error":"pair_again"],origin);return }
            do {
                let file = try filePayload(url);self.sessionExpires = Date().addingTimeInterval(900)
                self.respond(connection,200,["version":1,"id":UUID().uuidString,"caseId":caseID.map { $0 as Any } ?? NSNull(),"family":family,"model":model,"createdAt":ISO8601DateFormatter().string(from:Date()),"file":file],origin)
                self.statusField.stringValue = self.copy("File transferred. Review it in Hub.","Файл передан. Проверьте его в Hub.")
            } catch { self.respond(connection,400,["error":"unsupported_or_large_file"],origin) }
        }
    }
}

if CommandLine.arguments.contains("--self-test") {
    do { try bridgeSelfTest() } catch { fputs("Bridge verification failed\n",stderr);exit(1) }
} else {
    let app = NSApplication.shared
    let delegate = BridgeApp();app.delegate = delegate;app.setActivationPolicy(.regular);app.run()
}
