package app.lifeos.device

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import org.json.JSONObject

class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = draw(context)

  companion object {
    const val KEY = "widget"

    fun draw(context: Context) {
      val saved = Store(context).prefs.getString(KEY, null)?.let { JSONObject(it) }
      val views = RemoteViews(context.packageName, R.layout.lifeos_widget)
      if (saved != null && saved.getString("date") == today()) {
        val lines = saved.getJSONArray("lines")
        views.setTextViewText(R.id.widget_title, saved.getString("title"))
        views.setTextViewText(R.id.widget_lines, (0 until lines.length()).joinToString("\n") { lines.getString(it) })
        views.setTextViewText(R.id.widget_footer, saved.getString("footer"))
      } else {
        views.setTextViewText(R.id.widget_title, "LifeOS")
        views.setTextViewText(R.id.widget_lines, "Open the app to see today")
        views.setTextViewText(R.id.widget_footer, "")
      }
      views.setOnClickPendingIntent(R.id.widget_root, open(context, 0, "lifeos:///"))
      views.setOnClickPendingIntent(R.id.widget_add, open(context, 1, "lifeos:///tasks?add=${System.currentTimeMillis()}"))
      AppWidgetManager.getInstance(context).updateAppWidget(ComponentName(context, TodayWidget::class.java), views)
    }

    private fun open(context: Context, code: Int, url: String): PendingIntent = PendingIntent.getActivity(
      context,
      code,
      Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }
}
