package com.shahilkhan001.touristsafety.core.config

import com.shahilkhan001.touristsafety.BuildConfig

data class SupabasePublicConfiguration(
    val url: String,
    val publishableKey: String,
)

data class AppEnvironment(
    val apiBaseUrl: String,
    val webBaseUrl: String,
    val supabase: SupabasePublicConfiguration?,
) {
    companion object {
        fun fromBuildConfig(): AppEnvironment {
            val supabaseUrl = BuildConfig.SUPABASE_URL.trim().ifEmpty { null }
            val supabasePublishableKey =
                BuildConfig.SUPABASE_PUBLISHABLE_KEY.trim().ifEmpty { null }

            check((supabaseUrl == null) == (supabasePublishableKey == null)) {
                "Supabase URL and publishable key must be configured together."
            }

            return AppEnvironment(
                apiBaseUrl = BuildConfig.API_BASE_URL,
                webBaseUrl = BuildConfig.WEB_BASE_URL,
                supabase = if (supabaseUrl != null && supabasePublishableKey != null) {
                    SupabasePublicConfiguration(
                        url = supabaseUrl,
                        publishableKey = supabasePublishableKey,
                    )
                } else {
                    null
                },
            )
        }
    }
}
