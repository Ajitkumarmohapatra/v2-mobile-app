package expo.modules.installreferrer

import android.content.Context
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerClient.InstallReferrerResponse
import com.android.installreferrer.api.InstallReferrerStateListener
import com.android.installreferrer.api.ReferrerDetails
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Thin bridge over the Play Install Referrer Library.
 *
 * Deliberately does nothing but read and hand back: the referrer string is a
 * query string whose meaning belongs to the JS side, which already has one
 * parser shared with the deep-link path. Duplicating that parse in Kotlin would
 * be a second opinion about what a referral code is.
 *
 * https://developer.android.com/google/play/installreferrer/library
 */
class InstallReferrerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("BlinkInstallReferrer")

    AsyncFunction("getInstallReferrerAsync") { promise: Promise ->
      readInstallReferrer(promise)
    }
  }

  private fun readInstallReferrer(promise: Promise) {
    val client = try {
      InstallReferrerClient.newBuilder(context).build()
    } catch (error: Throwable) {
      promise.resolve(failure(error.message))
      return
    }

    // `onInstallReferrerSetupFinished` and `onInstallReferrerServiceDisconnected`
    // can both fire, and a disconnect can follow a successful setup. Resolving a
    // Promise twice is a hard error, so the first outcome wins and the rest are
    // dropped.
    val settled = AtomicBoolean(false)

    fun settle(result: Map<String, Any?>) {
      if (settled.compareAndSet(false, true)) {
        promise.resolve(result)
      }
      runCatching { client.endConnection() }
    }

    try {
      client.startConnection(object : InstallReferrerStateListener {
        override fun onInstallReferrerSetupFinished(responseCode: Int) {
          when (responseCode) {
            InstallReferrerResponse.OK -> settle(readDetails(client))

            // The installed Play Store predates the API, or there is no Play
            // Store at all (sideload, non-GMS device). Not an error, and never
            // worth retrying on this device.
            InstallReferrerResponse.FEATURE_NOT_SUPPORTED ->
              settle(status(STATUS_UNSUPPORTED))

            // Transient — Play is updating, or the service refused the bind.
            // The JS side is allowed to try again on a later launch.
            else -> settle(failure("install_referrer_response_$responseCode"))
          }
        }

        override fun onInstallReferrerServiceDisconnected() {
          settle(failure("install_referrer_service_disconnected"))
        }
      })
    } catch (error: Throwable) {
      // startConnection is documented as async but has historically thrown
      // SecurityException synchronously on some OEM builds.
      settle(failure(error.message))
    }
  }

  private fun readDetails(client: InstallReferrerClient): Map<String, Any?> {
    val details: ReferrerDetails = try {
      client.installReferrer
    } catch (error: Throwable) {
      return failure(error.message)
    }

    val referrer = details.installReferrer
    return mapOf(
      "status" to if (referrer.isNullOrBlank()) STATUS_EMPTY else STATUS_CAPTURED,
      "installReferrer" to referrer,
      "referrerClickTimestampSeconds" to details.referrerClickTimestampSeconds,
      "installBeginTimestampSeconds" to details.installBeginTimestampSeconds,
      // Google-signed timestamps. The client-side pair above comes off the
      // device clock and is trivially spoofed; these are what the backend can
      // cross-check an install window against.
      "referrerClickTimestampServerSeconds" to
        details.referrerClickTimestampServerSeconds,
      "installBeginTimestampServerSeconds" to
        details.installBeginTimestampServerSeconds,
      // App version present on the device when Play first stored the referrer —
      // distinguishes a genuine fresh install from a reinstall over an update.
      "installVersion" to details.installVersion,
      "googlePlayInstantParam" to details.googlePlayInstantParam,
      "errorMessage" to null,
    )
  }

  private fun status(status: String): Map<String, Any?> = mapOf(
    "status" to status,
    "installReferrer" to null,
    "referrerClickTimestampSeconds" to null,
    "installBeginTimestampSeconds" to null,
    "referrerClickTimestampServerSeconds" to null,
    "installBeginTimestampServerSeconds" to null,
    "installVersion" to null,
    "googlePlayInstantParam" to false,
    "errorMessage" to null,
  )

  private fun failure(message: String?): Map<String, Any?> =
    status(STATUS_FAILED) + mapOf("errorMessage" to (message ?: "unknown_error"))

  private companion object {
    const val STATUS_CAPTURED = "captured"
    const val STATUS_EMPTY = "empty"
    const val STATUS_UNSUPPORTED = "unsupported"
    const val STATUS_FAILED = "failed"
  }
}
