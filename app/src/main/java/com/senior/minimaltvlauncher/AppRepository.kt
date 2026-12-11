package com.senior.minimaltvlauncher

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

data class TvChannel(
    val id: String,
    val name: String,
    val url: String,
    val country: String,
    val countryName: String,
    val flag: String,
    val categories: List<String>,
    val logo: String,
    val quality: String,
    val userAgent: String,
    val referrer: String,
)

data class TvCountry(val code: String, val name: String, val flag: String, val count: Int)
data class TvCategory(val id: String, val name: String, val count: Int)
data class TvCatalog(val channels: List<TvChannel>, val countries: List<TvCountry>, val categories: List<TvCategory>)

/** Carrega o catálogo público diretamente na TV e mantém uma cópia local para uso sem rede. */
class AppRepository(context: Context) {
    private val cache = File(context.filesDir, "catalogo")
    private val api = "https://iptv-org.github.io/api"
    private val files = listOf("channels", "streams", "logos", "categories", "countries", "blocklist", "feeds")
    private val maxCacheAge = TimeUnit.HOURS.toMillis(12)

    fun loadCatalog(onStatus: (String) -> Unit, onReady: (TvCatalog) -> Unit, onError: (String) -> Unit) {
        thread(name = "menininha-catalogo") {
            var completeCache = false
            try {
                cache.mkdirs()
                val local = mutableMapOf<String, JSONArray>()
                completeCache = files.all { File(cache, "$it.json").isFile }
                if (completeCache) {
                    files.forEach { name -> local[name] = JSONArray(File(cache, "$name.json").readText(Charsets.UTF_8)) }
                    onReady(buildCatalog(local))
                    onStatus("Catálogo salvo na TV · atualizando em segundo plano…")
                }
                var downloaded = false
                files.forEachIndexed { index, name ->
                    onStatus("Preparando canais do mundo todo (${index + 1}/${files.size})…")
                    val file = File(cache, "$name.json")
                    val hasFreshCopy = file.isFile && System.currentTimeMillis() - file.lastModified() < maxCacheAge
                    if (!hasFreshCopy) {
                        try {
                            val bytes = download("$api/$name.json")
                            val temp = File(cache, "$name.tmp")
                            temp.writeBytes(bytes)
                            if (!temp.renameTo(file)) { file.writeBytes(bytes); temp.delete() }
                            downloaded = true
                        } catch (e: Exception) {
                            if (!file.isFile) throw e
                        }
                    }
                    local[name] = JSONArray(file.readText(Charsets.UTF_8))
                }
                val result = buildCatalog(local)
                onReady(result)
                if (!downloaded) onStatus("Catálogo pronto · ${result.channels.size} canais")
                else onStatus("Catálogo atualizado · ${result.channels.size} canais")
            } catch (e: Exception) {
                if (completeCache) onStatus("Sem internet: mostrando o catálogo já salvo nesta TV.")
                else onError("Não consegui carregar os canais. Confira a internet da TV e tente novamente. (${e.message ?: "erro de conexão"})")
            }
        }
    }

    private fun download(address: String): ByteArray {
        val connection = URL(address).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 8_000
            connection.readTimeout = 120_000
            connection.setRequestProperty("User-Agent", "MenininhaTV/1.0 (Android TV)")
            connection.setRequestProperty("Accept", "application/json")
            connection.instanceFollowRedirects = true
            if (connection.responseCode !in 200..299) error("HTTP ${connection.responseCode}")
            return connection.inputStream.use { it.readBytes() }
        } finally { connection.disconnect() }
    }

    private fun buildCatalog(data: Map<String, JSONArray>): TvCatalog {
        val countriesByCode = mutableMapOf<String, JSONObject>()
        data["countries"]!!.forEach { raw ->
            val item = raw as JSONObject
            countriesByCode[item.optString("code").uppercase()] = item
        }
        val channelById = mutableMapOf<String, JSONObject>()
        data["channels"]!!.forEach { raw ->
            val item = raw as JSONObject
            val id = item.optString("id")
            if (id.isNotBlank()) channelById[id] = item
        }
        val blocked = mutableSetOf<String>()
        data["blocklist"]!!.forEach { raw -> (raw as JSONObject).optString("channel").takeIf { it.isNotBlank() }?.let(blocked::add) }

        val logos = mutableMapOf<String, Pair<Int, String>>()
        data["logos"]!!.forEach { raw ->
            val item = raw as JSONObject
            val id = item.optString("channel")
            val url = item.optString("url")
            if (id.isNotBlank() && isAllowedHttpsUrl(url)) {
                val score = (if (item.optBoolean("in_use")) 1_000_000 else 0) + item.optInt("width") * item.optInt("height")
                if (score > (logos[id]?.first ?: -1)) logos[id] = score to url
            }
        }

        val best = mutableMapOf<String, JSONObject>()
        data["streams"]!!.forEach { raw ->
            val stream = raw as JSONObject
            val channel = stream.optString("channel")
            val url = stream.optString("url")
            if (channel.isBlank() || !isAllowedHttpsUrl(url) || blocked.contains(channel)) return@forEach
            val current = best[channel]
            if (current == null || qualityScore(stream.optString("quality")) > qualityScore(current.optString("quality"))) best[channel] = stream
        }

        val languageByChannel = mutableMapOf<String, MutableSet<String>>()
        data["feeds"]!!.forEach { raw ->
            val feed = raw as JSONObject
            val channel = feed.optString("channel")
            val langs = feed.optJSONArray("languages") ?: JSONArray()
            if (channel.isNotBlank()) for (i in 0 until langs.length()) languageByChannel.getOrPut(channel) { mutableSetOf() }.add(langs.optString(i))
        }

        val result = best.mapNotNull { (id, stream) ->
            val channel = channelById[id] ?: return@mapNotNull null
            val categories = channel.optJSONArray("categories")?.toStringList().orEmpty()
            if (channel.optBoolean("is_nsfw") || categories.any { it.equals("xxx", true) }) return@mapNotNull null
            val code = channel.optString("country").uppercase()
            val country = countriesByCode[code]
            TvChannel(
                id = id,
                name = channel.optString("name").ifBlank { stream.optString("title").ifBlank { "Canal" } },
                url = stream.optString("url"),
                country = code,
                countryName = country?.optString("name").orEmpty(),
                flag = country?.optString("flag").orEmpty(),
                categories = categories.ifEmpty { listOf("outros") },
                logo = logos[id]?.second.orEmpty(),
                quality = stream.optString("quality"),
                userAgent = stream.optString("user_agent"),
                referrer = stream.optString("referrer"),
            )
        }.sortedBy { it.name.lowercase() }

        val countryCounts = result.groupingBy { it.country }.eachCount()
        val countries = countryCounts.mapNotNull { (code, count) ->
            val item = countriesByCode[code] ?: return@mapNotNull null
            TvCountry(code, item.optString("name", code), item.optString("flag"), count)
        }.sortedByDescending { it.count }

        val categoryNames = mutableMapOf<String, String>()
        data["categories"]!!.forEach { raw ->
            val item = raw as JSONObject
            categoryNames[item.optString("id")] = item.optString("name")
        }
        val categoryCounts = result.flatMap { it.categories }.groupingBy { it }.eachCount()
        val categories = categoryCounts.map { (id, count) -> TvCategory(id, categoryNames[id] ?: id.replaceFirstChar { it.uppercase() }, count) }
            .sortedWith(compareByDescending<TvCategory> { it.count }.thenBy { it.name })
        return TvCatalog(result, countries, categories)
    }

    private fun qualityScore(value: String): Int = when (value.lowercase()) {
        "2160p" -> 6; "1440p" -> 5; "1080p" -> 4; "720p" -> 3; "576p" -> 2; "480p" -> 1; else -> 0
    }

    private fun JSONArray.toStringList(): List<String> = (0 until length()).map { optString(it) }.filter { it.isNotBlank() }
}





internal fun isAllowedHttpsUrl(address: String): Boolean {
    val uri = try { URI(address.trim()) } catch (_: Exception) { return false }
    return uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank() && uri.userInfo == null
}

private inline fun JSONArray.forEach(action: (Any?) -> Unit) {
    for (index in 0 until length()) action(get(index))
}
