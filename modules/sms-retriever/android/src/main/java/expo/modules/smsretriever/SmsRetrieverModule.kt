package expo.modules.smsretriever

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Play Services SMS Retriever — automatic OTP, no READ_SMS.
 *
 * Play delivers the message only when the SMS last line is this app's
 * 11-character hash (package name + signing cert). Debug, EAS, and Play App
 * Signing each produce a different hash.
 *
 * https://developers.google.com/identity/sms-retriever/overview
 */
class SmsRetrieverModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("BlinkSmsRetriever")

    Events(EVENT_SMS_RECEIVED, EVENT_TIMEOUT)

    OnDestroy {
      unregisterReceiverQuietly()
    }

    AsyncFunction("startSmsRetriever") { promise: Promise ->
      startListening(promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("getAppHash") {
      computeAppHash()
    }.runOnQueue(Queues.DEFAULT)
  }

  private fun startListening(promise: Promise) {
    val settled = AtomicBoolean(false)
    fun settle(started: Boolean) {
      if (settled.compareAndSet(false, true)) {
        promise.resolve(started)
      }
    }

    val appContext = try {
      context.applicationContext
    } catch (error: Throwable) {
      settle(false)
      return
    }

    unregisterReceiverQuietly()

    val nextReceiver = object : BroadcastReceiver() {
      override fun onReceive(broadcastContext: Context, intent: Intent) {
        if (SmsRetriever.SMS_RETRIEVED_ACTION != intent.action) return

        val extras = intent.extras ?: return
        val status = extras.get(SmsRetriever.EXTRA_STATUS) as? Status ?: return

        when (status.statusCode) {
          CommonStatusCodes.SUCCESS -> {
            val message = extras.getString(SmsRetriever.EXTRA_SMS_MESSAGE)
            sendEvent(EVENT_SMS_RECEIVED, mapOf("message" to (message ?: "")))
            unregisterReceiverQuietly()
          }
          CommonStatusCodes.TIMEOUT -> {
            sendEvent(EVENT_TIMEOUT, emptyMap<String, Any>())
            unregisterReceiverQuietly()
          }
        }
      }
    }

    try {
      val filter = IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        appContext.registerReceiver(
          nextReceiver,
          filter,
          SmsRetriever.SEND_PERMISSION,
          null,
          Context.RECEIVER_EXPORTED,
        )
      } else {
        @Suppress("UnspecifiedRegisterReceiverFlag")
        appContext.registerReceiver(
          nextReceiver,
          filter,
          SmsRetriever.SEND_PERMISSION,
          null,
        )
      }
      receiver = nextReceiver
    } catch (error: Throwable) {
      settle(false)
      return
    }

    try {
      SmsRetriever.getClient(appContext).startSmsRetriever()
        .addOnSuccessListener { settle(true) }
        .addOnFailureListener {
          unregisterReceiverQuietly()
          settle(false)
        }
    } catch (error: Throwable) {
      unregisterReceiverQuietly()
      settle(false)
    }
  }

  private fun unregisterReceiverQuietly() {
    val current = receiver ?: return
    receiver = null
    val host = this.appContext.reactContext?.applicationContext ?: return
    runCatching { host.unregisterReceiver(current) }
  }

  /**
   * Google AppSignatureHelper: SHA-256 of `packageName + " " + certHex`,
   * first 9 bytes, Base64 without padding, 11 characters.
   */
  private fun computeAppHash(): String? {
    val appContext = try {
      context.applicationContext
    } catch (_: Throwable) {
      return null
    }
    val packageName = appContext.packageName
    val signatures = signingSignatures(appContext) ?: return null

    for (signature in signatures) {
      val hash = hashFor(packageName, signature.toCharsString())
      if (hash != null) return hash
    }
    return null
  }

  private fun signingSignatures(appContext: Context): Array<android.content.pm.Signature>? {
    val packageManager = appContext.packageManager
    val packageName = appContext.packageName
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        val info = packageManager.getPackageInfo(
          packageName,
          PackageManager.GET_SIGNING_CERTIFICATES,
        )
        info.signingInfo?.apkContentsSigners
      } else {
        @Suppress("DEPRECATION")
        val info = packageManager.getPackageInfo(
          packageName,
          PackageManager.GET_SIGNATURES,
        )
        info.signatures
      }
    } catch (_: Throwable) {
      null
    }
  }

  private fun hashFor(packageName: String, signatureHex: String): String? {
    return try {
      val digest = MessageDigest.getInstance(HASH_TYPE)
      digest.update("$packageName $signatureHex".toByteArray(StandardCharsets.UTF_8))
      val truncated = digest.digest().copyOfRange(0, NUM_HASHED_BYTES)
      val encoded = Base64.encodeToString(
        truncated,
        Base64.NO_PADDING or Base64.NO_WRAP,
      )
      if (encoded.length < NUM_BASE64_CHAR) null
      else encoded.substring(0, NUM_BASE64_CHAR)
    } catch (_: Throwable) {
      null
    }
  }

  private companion object {
    const val EVENT_SMS_RECEIVED = "onSmsReceived"
    const val EVENT_TIMEOUT = "onTimeout"
    const val HASH_TYPE = "SHA-256"
    const val NUM_HASHED_BYTES = 9
    const val NUM_BASE64_CHAR = 11
  }
}
