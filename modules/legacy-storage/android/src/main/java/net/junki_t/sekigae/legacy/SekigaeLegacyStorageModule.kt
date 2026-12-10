package net.junki_t.sekigae.legacy

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

class SekigaeLegacyStorageModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SekigaeLegacyStorage")

    AsyncFunction("readLegacyData") {
      val context = requireNotNull(appContext.reactContext) { "React context is unavailable" }
      // Do not edit, clear, or initialize the original SharedPreferences.
      val stored = context.getSharedPreferences("Sekigae_Data", Context.MODE_PRIVATE).all
      val values = JSONObject()
      val keys = listOf(
        "man", "woman", "maxcount", "sekistatus", "m_wstatus",
        "People_Data", "rotateLabel", "colorLabel", "Before_Data"
      )
      for (key in keys) {
        if (!stored.containsKey(key)) continue
        val value = stored[key]
        values.put(key, if (value is Set<*>) JSONArray(value.toList()) else value)
      }
      if (values.length() == 0) null
      else JSONObject().put("platform", "android").put("values", values).toString()
    }
  }
}
