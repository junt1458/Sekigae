import ExpoModulesCore
import Foundation

public class SekigaeLegacyStorageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SekigaeLegacyStorage")

    AsyncFunction("readLegacyData") { () throws -> String? in
      guard let identifier = Bundle.main.bundleIdentifier else {
        throw NSError(domain: "SekigaeLegacyStorage", code: 1,
                      userInfo: [NSLocalizedDescriptionKey: "Bundle identifier is unavailable"])
      }
      // Only read persisted values from this application's original domain.
      let stored = UserDefaults.standard.persistentDomain(forName: identifier) ?? [:]
      let keys = ["Max", "Man", "Woman", "Status", "M_W", "P_D", "B_D", "RL"]
      var values: [String: Any] = [:]
      for key in keys {
        if let value = stored[key] {
          values[key] = value
        }
      }
      if values.isEmpty { return nil }
      let data = try JSONSerialization.data(withJSONObject: [
        "platform": "ios", "values": values
      ])
      return String(decoding: data, as: UTF8.self)
    }
  }
}
