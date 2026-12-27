package app.lifeos.device

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.provider.Telephony
import android.speech.RecognizerIntent
import android.telecom.TelecomManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val LISTEN_REQUEST = 7301

class DeviceModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val store by lazy { Store(context) }
  private var listening: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("LifeOsDevice")

    Function("getString") { key: String -> store.prefs.getString("app:$key", null) }

    Function("setString") { key: String, value: String? ->
      store.prefs.edit().putString("app:$key", value).apply()
    }

    AsyncFunction("listen") { prompt: String, promise: Promise ->
      listening?.resolve(null)
      listening = promise
      val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN") // writes Hindi words in English letters
        .putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
      try {
        appContext.throwingActivity.startActivityForResult(intent, LISTEN_REQUEST)
      } catch (e: ActivityNotFoundException) {
        listening = null
        promise.reject(CodedException("NO_SPEECH_APP", "Voice typing needs the Google app on this phone.", e))
      }
    }

    OnActivityResult { _, result ->
      if (result.requestCode == LISTEN_REQUEST) {
        val words = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        listening?.resolve(if (result.resultCode == Activity.RESULT_OK) words else null)
        listening = null
      }
    }

    AsyncFunction("readSms") { after: Double ->
      val found = mutableListOf<Map<String, Any>>()
      context.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE),
        "${Telephony.Sms.DATE} > ?",
        arrayOf(after.toLong().toString()),
        "${Telephony.Sms.DATE} ASC"
      )?.use {
        while (it.moveToNext()) {
          found += mapOf("from" to (it.getString(0) ?: ""), "text" to (it.getString(1) ?: ""), "date" to it.getLong(2).toDouble())
        }
      }
      found
    }

    Function("isLimiterOn") {
      val name = ComponentName(context, AppLimitService::class.java)
      Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')?.any { ComponentName.unflattenFromString(it) == name } ?: false
    }

    AsyncFunction("getApps") {
      val pm = context.packageManager
      // Limiting these could lock the user out of calls, of settings, or of the limits themselves
      val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      val never = setOf(
        context.packageName,
        pm.resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName,
        pm.resolveActivity(Intent(Settings.ACTION_SETTINGS), 0)?.activityInfo?.packageName,
        context.getSystemService(TelecomManager::class.java)?.defaultDialerPackage
      )
      pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
        .distinctBy { it.activityInfo.packageName }
        .filter { it.activityInfo.packageName !in never }
        .map {
          val app = it.activityInfo.packageName
          mapOf(
            "packageName" to app,
            "name" to it.loadLabel(pm).toString(),
            "minutes" to store.limit(app),
            "usedSeconds" to (store.used(app) / 1000).toInt()
          )
        }
    }

    Function("setLimit") { packageName: String, minutes: Int? -> store.setLimit(packageName, minutes) }

    Function("setWidget") { json: String? ->
      store.prefs.edit().putString(TodayWidget.KEY, json).apply()
      TodayWidget.draw(context)
    }
  }
}
