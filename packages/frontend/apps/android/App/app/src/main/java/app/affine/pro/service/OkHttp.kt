package app.affine.pro.service

import app.affine.pro.AFFiNEApp
import app.affine.pro.CapacitorConfig
import app.affine.pro.utils.dataStore
import app.affine.pro.utils.del
import app.affine.pro.utils.set
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.OkHttpClient
import timber.log.Timber
import java.util.concurrent.ConcurrentHashMap

object NetworkPermission : okhttp3.Interceptor {
    @Volatile var activity: java.lang.ref.WeakReference<android.app.Activity>? = null

    override fun intercept(chain: okhttp3.Interceptor.Chain): okhttp3.Response {
        val request = chain.request()
        val url = request.url
        val owner = activity?.get() ?: throw java.io.IOException("No foreground window")
        if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper())
            throw java.io.IOException("Network access denied")
        val decision = java.util.concurrent.CompletableFuture<Boolean>()
        val destination = url.newBuilder().username("").password("").encodedPath("/").query(null).fragment(null).build()
        val reason = when {
            url.encodedPath.startsWith("/api/auth/") -> "Sign in or refresh a session"
            url.encodedPath.endsWith("/graphql") -> "Read or update workspace data"
            else -> "Send a network request"
        }
        owner.runOnUiThread {
            if (owner.isFinishing || owner.isDestroyed || decision.isDone || activity?.get() !== owner) {
                decision.complete(false)
                return@runOnUiThread
            }
            val prompt = android.app.AlertDialog.Builder(owner)
                .setTitle("Allow network access?")
                .setMessage("$reason\n${request.method} $destination")
                .setNegativeButton("Deny") { _, _ -> decision.complete(false) }
                .setPositiveButton("Allow") { _, _ -> decision.complete(true) }
                .setOnCancelListener { decision.complete(false) }
                .show()
            decision.whenComplete { _, _ -> owner.runOnUiThread { prompt.dismiss() } }
        }
        val allowed = try { decision.get(60, java.util.concurrent.TimeUnit.SECONDS) }
            catch (_: Exception) { decision.complete(false); false }
        if (!allowed || activity?.get() !== owner) throw java.io.IOException("Network access denied")
        return chain.proceed(request)
    }
}

object OkHttp {

    val client = OkHttpClient.Builder()
        .followRedirects(false)
        .followSslRedirects(false)
        .retryOnConnectionFailure(false)
        .addInterceptor(NetworkPermission)
        .cookieJar(object : CookieJar {

            override fun loadForRequest(url: HttpUrl): List<Cookie> {
                val cookies = CookieStore.getCookies(url.host)
                return cookies
            }

            override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
                CookieStore.saveCookies(url.host, cookies)
            }
        })
        .addInterceptor {
            it.proceed(
                it.request()
                    .newBuilder()
                    .addHeader("x-affine-version", CapacitorConfig.getAffineVersion())
                    .build()
            )
        }
        .build()

}

object AuthHttp {
    val client = OkHttpClient.Builder()
        .followRedirects(false)
        .followSslRedirects(false)
        .retryOnConnectionFailure(false)
        .addInterceptor(NetworkPermission)
        .cookieJar(CookieJar.NO_COOKIES)
        .addInterceptor {
            it.proceed(
                it.request()
                    .newBuilder()
                    .addHeader("x-affine-version", CapacitorConfig.getAffineVersion())
                    .build()
            )
        }
        .build()
}

object CookieStore {

    const val AFFINE_SESSION = "affine_session"
    const val AFFINE_USER_ID = "affine_user_id"
    const val AFFINE_CSRF_TOKEN = "affine_csrf_token"

    private val _cookies = ConcurrentHashMap<String, List<Cookie>>()

    fun saveCookies(host: String, cookies: List<Cookie>) {
        _cookies[host] = cookies
        MainScope().launch(Dispatchers.IO) {
            cookies.find { it.name == AFFINE_USER_ID }?.let {
                Timber.d("Update user id [${it.value}]")
                AFFiNEApp.context().dataStore.set(host + AFFINE_USER_ID, it.toString())
            }
            cookies.find { it.name == AFFINE_CSRF_TOKEN }?.let {
                AFFiNEApp.context().dataStore.set(host + AFFINE_CSRF_TOKEN, it.toString())
            }
        }
    }

    fun getCookies(host: String) = _cookies[host] ?: emptyList()

    fun clearAuthCookies(host: String) {
        val cookies = _cookies[host] ?: emptyList()
        _cookies[host] = cookies.filter {
            it.name != AFFINE_SESSION && it.name != AFFINE_USER_ID && it.name != AFFINE_CSRF_TOKEN
        }
        MainScope().launch(Dispatchers.IO) {
            AFFiNEApp.context().dataStore.del(host + AFFINE_USER_ID)
            AFFiNEApp.context().dataStore.del(host + AFFINE_CSRF_TOKEN)
        }
    }

    fun getCookie(url: HttpUrl, name: String) = url.host
        .let { _cookies[it] }
        ?.find { cookie -> cookie.name == name }
        ?.value
}
