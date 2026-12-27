// Runs macOS in a window on a Mac with an Apple chip, with Apple's own
// Virtualization framework. The app starts it and talks to it over a local
// socket in the same words that it uses for QEMU (QMP).
//
//   any-mac latest                              the address of the newest macOS that this Mac can run
//   any-mac install --dir D --image F --disk N  puts that macOS on a new disk of N GB
//   any-mac run --dir D --control SOCKET --memory N --cores N --mac ADDRESS --name NAME [--sound] [--share FOLDER]
//
// D holds disk.img, start.img (what the Mac starts with) and mac.json (which Mac it is).
import AppKit
import Virtualization

struct Failed: Error, LocalizedError { let why: String; var errorDescription: String? { why } }

func end(_ error: Error) -> Never {
    FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
    exit(1)
}

var options: [String: String] = [:]
var rest = Array(CommandLine.arguments.dropFirst(2))
while !rest.isEmpty {
    let key = rest.removeFirst()
    if let value = rest.first, !value.hasPrefix("--") { options[key] = value; rest.removeFirst() } else { options[key] = "" }
}
func option(_ key: String) -> String {
    guard let value = options[key], !value.isEmpty else { end(Failed(why: "\(key) is missing")) }
    return value
}
func number(_ key: String) -> Int {
    guard let n = Int(option(key)), n > 0 else { end(Failed(why: "\(key) is not a number")) }
    return n
}
func file(_ name: String) -> URL { URL(fileURLWithPath: option("--dir")).appendingPathComponent(name) }

/// Which Mac a system is. It stays the same for as long as the system lives.
struct Mac: Codable {
    var model: Data
    var id: Data

    func platform() throws -> VZMacPlatformConfiguration {
        guard let model = VZMacHardwareModel(dataRepresentation: model), let id = VZMacMachineIdentifier(dataRepresentation: id) else {
            throw Failed(why: "The description of this macOS is broken")
        }
        guard model.isSupported else { throw Failed(why: "This macOS needs a newer Mac or a newer macOS around it") }
        let p = VZMacPlatformConfiguration()
        p.hardwareModel = model
        p.machineIdentifier = id
        p.auxiliaryStorage = VZMacAuxiliaryStorage(url: file("start.img"))
        return p
    }
}

func configuration(_ platform: VZMacPlatformConfiguration, cores: Int, memory: UInt64) throws -> VZVirtualMachineConfiguration {
    let c = VZVirtualMachineConfiguration()
    c.platform = platform
    c.bootLoader = VZMacOSBootLoader()
    c.cpuCount = min(max(cores, VZVirtualMachineConfiguration.minimumAllowedCPUCount), VZVirtualMachineConfiguration.maximumAllowedCPUCount)
    c.memorySize = min(max(memory, VZVirtualMachineConfiguration.minimumAllowedMemorySize), VZVirtualMachineConfiguration.maximumAllowedMemorySize)
    c.storageDevices = [VZVirtioBlockDeviceConfiguration(attachment: try VZDiskImageStorageDeviceAttachment(url: file("disk.img"), readOnly: false))]
    let network = VZVirtioNetworkDeviceConfiguration()
    network.attachment = VZNATNetworkDeviceAttachment()
    if let address = options["--mac"].flatMap(VZMACAddress.init(string:)) { network.macAddress = address }
    c.networkDevices = [network]
    let graphics = VZMacGraphicsDeviceConfiguration()
    let scale = NSScreen.main?.backingScaleFactor ?? 2
    graphics.displays = [VZMacGraphicsDisplayConfiguration(widthInPixels: Int(1280 * scale), heightInPixels: Int(800 * scale), pixelsPerInch: Int(110 * scale))]
    c.graphicsDevices = [graphics]
    c.keyboards = [VZMacKeyboardConfiguration()]
    c.pointingDevices = [VZMacTrackpadConfiguration(), VZUSBScreenCoordinatePointingDeviceConfiguration()]
    if options["--sound"] != nil {
        let sound = VZVirtioSoundDeviceConfiguration(), out = VZVirtioSoundDeviceOutputStreamConfiguration()
        out.sink = VZHostAudioOutputStreamSink()
        sound.streams = [out]
        c.audioDevices = [sound]
    }
    if let folder = options["--share"], !folder.isEmpty {
        let shared = VZVirtioFileSystemDeviceConfiguration(tag: VZVirtioFileSystemDeviceConfiguration.macOSGuestAutomountTag)
        shared.share = VZSingleDirectoryShare(directory: VZSharedDirectory(url: URL(fileURLWithPath: folder), readOnly: false))
        c.directorySharingDevices = [shared]
    }
    try c.validate()
    return c
}

// MARK: Installing

@MainActor func install() async throws {
    let image = try await VZMacOSRestoreImage.image(from: URL(fileURLWithPath: option("--image")))
    guard let needs = image.mostFeaturefulSupportedConfiguration, needs.hardwareModel.isSupported else {
        throw Failed(why: "This Mac can't run that macOS")
    }
    let id = VZMacMachineIdentifier()
    _ = try VZMacAuxiliaryStorage(creatingStorageAt: file("start.img"), hardwareModel: needs.hardwareModel, options: [.allowOverwrite])
    guard FileManager.default.createFile(atPath: file("disk.img").path, contents: nil) else { throw Failed(why: "There is no room for its disk") }
    let disk = try FileHandle(forWritingTo: file("disk.img"))
    try disk.truncate(atOffset: UInt64(number("--disk")) << 30) // takes room only for what is in it
    try disk.close()
    let mac = Mac(model: needs.hardwareModel.dataRepresentation, id: id.dataRepresentation)
    try JSONEncoder().encode(mac).write(to: file("mac.json"))
    let vm = VZVirtualMachine(configuration: try configuration(mac.platform(), cores: max(needs.minimumSupportedCPUCount, 4), memory: max(needs.minimumSupportedMemorySize, 4 << 30)))
    let installer = VZMacOSInstaller(virtualMachine: vm, restoringFromImageAt: URL(fileURLWithPath: option("--image")))
    let watch = installer.progress.observe(\.fractionCompleted) { p, _ in print("PROGRESS \(p.fractionCompleted)"); fflush(stdout) }
    defer { watch.invalidate() }
    try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in installer.install { done.resume(with: $0) } }
}

// MARK: Running

final class Runner: NSObject, NSApplicationDelegate, NSWindowDelegate, VZVirtualMachineDelegate {
    let vm: VZVirtualMachine
    var window: NSWindow!
    var talk: Int32 = -1

    init(_ vm: VZVirtualMachine) { self.vm = vm; super.init(); vm.delegate = self }

    func applicationDidFinishLaunching(_: Notification) {
        let view = VZVirtualMachineView()
        view.virtualMachine = vm
        view.capturesSystemKeys = true
        view.automaticallyReconfiguresDisplay = true
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 800), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = option("--name")
        window.contentView = view
        window.collectionBehavior = [.fullScreenPrimary]
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.center()
        show()
        window.makeFirstResponder(view)
        listen()
        vm.start { if case .failure(let e) = $0 { end(e) } }
    }

    /// Closing the window leaves the system on, as in the rest of the app.
    func windowShouldClose(_: NSWindow) -> Bool { window.orderOut(nil); return false }
    func applicationShouldHandleReopen(_: NSApplication, hasVisibleWindows _: Bool) -> Bool { show(); return false }
    func applicationShouldTerminate(_: NSApplication) -> NSApplication.TerminateReply { powerDown(); return .terminateCancel }
    func show() { window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }
    func powerDown() { try? vm.requestStop() }

    func guestDidStop(_: VZVirtualMachine) { say(["event": "SHUTDOWN"]); exit(0) }
    func virtualMachine(_: VZVirtualMachine, didStopWithError error: Error) { end(error) }

    // The words of QMP that the app uses.
    func say(_ what: [String: Any]) {
        guard talk >= 0, var line = try? JSONSerialization.data(withJSONObject: what) else { return }
        line.append(10)
        line.withUnsafeBytes { bytes in
            var at = 0
            while at < bytes.count {
                let n = write(talk, bytes.baseAddress! + at, bytes.count - at)
                if n <= 0 { return }
                at += n
            }
        }
    }

    func hear(_ line: Data) {
        guard let m = try? JSONSerialization.jsonObject(with: line) as? [String: Any], let word = m["execute"] as? String else { return }
        let id = m["id"] ?? 0
        let answer = { (r: Result<Void, Error>, event: String?) in
            switch r {
            case .success:
                if let event { self.say(["event": event]) }
                self.say(["id": id, "return": [String: Any]()])
            case .failure(let e): self.say(["id": id, "error": ["class": "GenericError", "desc": e.localizedDescription]])
            }
        }
        switch word {
        case "qmp_capabilities": answer(.success(()), nil)
        case "stop": vm.pause { answer($0, "STOP") }
        case "cont": if vm.state == .running { answer(.success(()), nil) } else { vm.resume { answer($0, "RESUME") } }
        case "system_powerdown": powerDown(); answer(.success(()), nil)
        case "show": show(); answer(.success(()), nil)
        case "quit": answer(.success(()), nil); vm.stop { _ in exit(0) }
        default: answer(.failure(Failed(why: "there is no \(word) here")), nil)
        }
    }

    func listen() {
        let path = option("--control"), server = socket(AF_UNIX, SOCK_STREAM, 0)
        var address = sockaddr_un()
        address.sun_family = sa_family_t(AF_UNIX)
        guard path.utf8.count < MemoryLayout.size(ofValue: address.sun_path) else { end(Failed(why: "the control address is too long")) }
        withUnsafeMutableBytes(of: &address.sun_path) { $0.copyBytes(from: path.utf8) }
        unlink(path)
        let bound = withUnsafePointer(to: &address) { p in p.withMemoryRebound(to: sockaddr.self, capacity: 1) { Darwin.bind(server, $0, socklen_t(MemoryLayout<sockaddr_un>.size)) } }
        guard bound == 0, Darwin.listen(server, 1) == 0 else { end(Failed(why: "the app can't be reached")) }
        signal(SIGPIPE, SIG_IGN)
        Thread.detachNewThread {
            while true {
                let to = accept(server, nil, nil)
                if to < 0 { continue }
                DispatchQueue.main.sync { self.talk = to; self.say(["QMP": ["version": [String: Any]()]]) }
                var waiting = Data(), buffer = [UInt8](repeating: 0, count: 4096)
                while case let n = read(to, &buffer, buffer.count), n > 0 {
                    waiting.append(contentsOf: buffer[..<n])
                    while let cut = waiting.firstIndex(of: 10) {
                        let line = Data(waiting[..<cut])
                        waiting = Data(waiting[(cut + 1)...])
                        DispatchQueue.main.async { self.hear(line) }
                    }
                }
                DispatchQueue.main.sync { if self.talk == to { self.talk = -1 } }
                close(to)
            }
        }
    }
}

func menu() -> NSMenu {
    let bar = NSMenu(), first = NSMenuItem(), inside = NSMenu()
    inside.addItem(withTitle: "Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "")
    inside.addItem(.separator())
    inside.addItem(withTitle: "Turn Off", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
    first.submenu = inside
    bar.addItem(first)
    return bar
}

// MARK: Starting

switch CommandLine.arguments.dropFirst().first {
case "able":
    print(VZVirtualMachine.isSupported)
case "latest":
    VZMacOSRestoreImage.fetchLatestSupported { r in
        switch r {
        case .success(let image): print(image.url.absoluteString, "\(image.operatingSystemVersion.majorVersion).\(image.operatingSystemVersion.minorVersion)"); exit(0)
        case .failure(let e): end(e)
        }
    }
    dispatchMain()
case "install":
    guard VZVirtualMachine.isSupported else { end(Failed(why: "This Mac can't run a system inside")) }
    Task { @MainActor in
        do { try await install(); exit(0) } catch { end(error) }
    }
    dispatchMain()
case "run":
    guard VZVirtualMachine.isSupported else { end(Failed(why: "This Mac can't run a system inside")) }
    do {
        let mac = try JSONDecoder().decode(Mac.self, from: Data(contentsOf: file("mac.json")))
        let app = NSApplication.shared
        let runner = Runner(VZVirtualMachine(configuration: try configuration(mac.platform(), cores: number("--cores"), memory: UInt64(number("--memory")) << 30)))
        app.setActivationPolicy(.regular)
        app.mainMenu = menu()
        app.delegate = runner
        app.run()
    } catch { end(error) }
default:
    end(Failed(why: "able, latest, install or run?"))
}
