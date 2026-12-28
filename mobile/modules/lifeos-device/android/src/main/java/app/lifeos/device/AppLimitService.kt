package app.lifeos.device

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast

/** Counts time in limited apps and presses Home when today's time is over. */
// shortcut: only the app that opened last is counted, so split screen and floating video of another app are missed
class AppLimitService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private val tick = Runnable { check() }
  private val store by lazy { Store(this) }
  private var current: String? = null
  private var since = 0L
  private var screenOn = true

  private val screen = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == Intent.ACTION_SCREEN_OFF) {
        bank()
        handler.removeCallbacks(tick)
        screenOn = false
      } else {
        // Unlocking returns to the same app without a new event
        screenOn = true
        since = SystemClock.elapsedRealtime()
        check()
      }
    }
  }

  override fun onServiceConnected() {
    registerReceiver(screen, IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_USER_PRESENT)
    })
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    val opened = event.packageName?.toString() ?: return
    if (opened == current && screenOn) return
    // The keyboard, notification shade and system dialogs appear on top of an app that is still in use
    val keyboard = Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD)?.substringBefore('/')
    if (opened == "android" || opened == "com.android.systemui" || opened == keyboard || !isApp(opened)) return
    bank()
    screenOn = true // also covers phones without a lock screen, which send no unlock event
    current = opened
    since = SystemClock.elapsedRealtime()
    check()
  }

  /** False for floating tools such as Samsung's edge panel or screenshot bar: the app under them is still in use. */
  private fun isApp(name: String): Boolean {
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    return packageManager.getLaunchIntentForPackage(name) != null ||
      packageManager.queryIntentActivities(home, 0).any { it.activityInfo.packageName == name }
  }

  /** Saves the time since the last call. */
  private fun bank() {
    val app = current ?: return
    val now = SystemClock.elapsedRealtime()
    if (screenOn && store.limit(app) != null) store.addUsed(app, now - since)
    since = now
  }

  private fun check() {
    handler.removeCallbacks(tick)
    val app = current ?: return
    val minutes = store.limit(app) ?: return
    bank()
    val left = minutes * 60_000L - store.used(app)
    if (left <= 0) {
      performGlobalAction(GLOBAL_ACTION_HOME)
      Toast.makeText(this, "Time is over for today. You set $minutes min.", Toast.LENGTH_LONG).show()
      current = null // opening it again is a new event, and goes Home again
    } else {
      handler.postDelayed(tick, minOf(left, 5_000L)) // saved often, so little is lost if Android stops us
    }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    bank()
    handler.removeCallbacks(tick)
    try {
      unregisterReceiver(screen)
    } catch (_: IllegalArgumentException) {
      // never connected
    }
    super.onDestroy()
  }
}
