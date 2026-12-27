package app.lifeos.device

import android.content.Context
import android.content.SharedPreferences
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

internal fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

/** Small values kept on this phone, shared by the app, the widget and the limiter. */
internal class Store(context: Context) {
  val prefs: SharedPreferences = context.getSharedPreferences("lifeos_device", Context.MODE_PRIVATE)

  /** Minutes allowed per day, or null for no limit. */
  fun limit(packageName: String): Int? =
    prefs.getInt("limit:$packageName", 0).takeIf { it > 0 }

  fun setLimit(packageName: String, minutes: Int?) {
    prefs.edit().apply {
      if (minutes == null) remove("limit:$packageName") else putInt("limit:$packageName", minutes)
    }.apply()
  }

  /** Milliseconds used today. Stored as "day|ms", so yesterday's time does not count. */
  fun used(packageName: String): Long {
    val (day, ms) = prefs.getString("used:$packageName", null)?.split("|") ?: return 0
    return if (day == today()) ms.toLong() else 0
  }

  fun addUsed(packageName: String, ms: Long) {
    prefs.edit().putString("used:$packageName", "${today()}|${used(packageName) + ms}").apply()
  }
}
