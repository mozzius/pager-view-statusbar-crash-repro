import ExpoModulesCore

public class MainThreadBlockerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MainThreadBlocker")

    // Runs on the JS thread; only queues the sleep on the main thread.
    Function("blockMainThread") { (ms: Double) in
      DispatchQueue.main.async {
        Thread.sleep(forTimeInterval: ms / 1000)
      }
    }
  }
}
