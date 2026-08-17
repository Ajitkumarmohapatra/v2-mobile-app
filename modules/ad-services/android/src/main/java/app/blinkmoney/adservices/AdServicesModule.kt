package app.blinkmoney.adservices

import android.content.Context
import com.google.android.gms.ads.identifier.AdvertisingIdClient
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Google Advertising ID (GAID), as seen from JS.
 *
 * Consent lives in the OS, not in the app: `isLimitAdTrackingEnabled` is the
 * user's answer and is honoured here rather than by any caller, so there is one
 * place that can decide the ID may leave the device. The zeroed ID is what Play
 * hands back when tracking is off on some builds — treated the same as absent.
 *
 * `getAdvertisingIdInfo` blocks, hence the background queue.
 */
private const val ZEROED_ADVERTISING_ID =
  "00000000-0000-0000-0000-000000000000"

class AdServicesModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AdServices")

    AsyncFunction<String?>("getAdvertisingId") {
      val info = AdvertisingIdClient.getAdvertisingIdInfo(context)
      val advertisingId = info.id?.trim()

      if (
        info.isLimitAdTrackingEnabled ||
          advertisingId.isNullOrEmpty() ||
          advertisingId == ZEROED_ADVERTISING_ID
      ) {
        null
      } else {
        advertisingId
      }
    }.runOnQueue(Queues.DEFAULT)
  }
}
