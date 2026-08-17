import ExpoModulesCore

#if canImport(AdServices)
  import AdServices
#endif

/**
 * Apple Search Ads attribution, as seen from JS.
 *
 * `AAAttribution.attributionToken()` is the only client-side input the backend's
 * APPLE branch can classify on, and the token is short-lived — it is fetched at
 * send time rather than cached at boot. Returns nil below iOS 14.3 and on any
 * platform without the AdServices framework, so the JS side gets `null` instead
 * of a throw it would have to special-case.
 */
public class AdServicesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AdServices")

    AsyncFunction("getAttributionToken") { () throws -> String? in
      #if canImport(AdServices)
        if #available(iOS 14.3, *) {
          return try AAAttribution.attributionToken()
        }
      #endif
      return nil
    }
  }
}
