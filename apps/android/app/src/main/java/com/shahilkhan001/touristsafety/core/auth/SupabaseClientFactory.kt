package com.shahilkhan001.touristsafety.core.auth

import android.content.Context
import com.shahilkhan001.touristsafety.core.config.AppEnvironment
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.FlowType
import io.github.jan.supabase.createSupabaseClient

object SupabaseClientFactory {
    fun create(
        context: Context,
        environment: AppEnvironment,
    ): SupabaseClient? {
        val configuration = environment.supabase ?: return null

        return createSupabaseClient(
            supabaseUrl = configuration.url,
            supabaseKey = configuration.publishableKey,
        ) {
            install(Auth) {
                flowType = FlowType.PKCE
                sessionManager =
                    KeystoreSessionManager(
                        context.applicationContext
                    )
                codeVerifierCache =
                    KeystoreCodeVerifierCache(
                        context.applicationContext
                    )
            }
        }
    }
}
