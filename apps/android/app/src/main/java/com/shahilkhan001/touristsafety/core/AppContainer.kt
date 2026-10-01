package com.shahilkhan001.touristsafety.core

import android.content.Context
import com.shahilkhan001.touristsafety.core.account.AccountsApi
import com.shahilkhan001.touristsafety.core.account.TouristAccountRepository
import com.shahilkhan001.touristsafety.core.auth.FileSafetyWarningAcknowledgementStore
import com.shahilkhan001.touristsafety.core.auth.SupabaseClientFactory
import com.shahilkhan001.touristsafety.core.auth.TouristAuthRepository
import com.shahilkhan001.touristsafety.core.config.AppEnvironment
import com.shahilkhan001.touristsafety.core.network.ApiClient
import io.github.jan.supabase.SupabaseClient

class AppContainer(
    context: Context,
) {
    val environment: AppEnvironment = AppEnvironment.fromBuildConfig()

    val apiClient: ApiClient = ApiClient(environment.apiBaseUrl)

    val accountsApi: AccountsApi = AccountsApi(apiClient)

    val safetyWarningAcknowledgementStore =
        FileSafetyWarningAcknowledgementStore(
            context.applicationContext
                .noBackupFilesDir
        )

    val supabaseClient: SupabaseClient? =
        SupabaseClientFactory.create(
            context = context.applicationContext,
            environment = environment,
        )

    val touristAccountRepository: TouristAccountRepository? =
        supabaseClient?.let { client ->
            TouristAccountRepository(
                supabaseClient = client,
                accountsApi = accountsApi,
            )
        }

    val touristAuthRepository: TouristAuthRepository? =
        supabaseClient?.let { client ->
            TouristAuthRepository(
                supabaseClient = client,
                accountsApi = accountsApi,
                signupConfirmationRedirectUrl =
                    "${environment.webBaseUrl}/auth/confirm?flow=android-signup",
                passwordResetRedirectUrl =
                    "${environment.webBaseUrl}/auth/confirm?flow=recovery",
            )
        }

    suspend fun close() {
        supabaseClient?.close()
        apiClient.close()
    }
}
