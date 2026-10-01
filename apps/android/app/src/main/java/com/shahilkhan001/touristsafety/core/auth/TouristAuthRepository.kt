package com.shahilkhan001.touristsafety.core.auth

import com.shahilkhan001.touristsafety.core.account.AccountView
import com.shahilkhan001.touristsafety.core.account.AccountsApi
import com.shahilkhan001.touristsafety.core.account.ApplicationRole
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.exception.AuthErrorCode
import io.github.jan.supabase.auth.exception.AuthRestException
import io.github.jan.supabase.auth.providers.builtin.Email
import io.ktor.http.isSuccess
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

sealed interface TouristAuthResult {
    data class Authenticated(
        val account: AccountView,
    ) : TouristAuthResult

    data class ConfirmationRequired(
        val email: String,
    ) : TouristAuthResult

    data class PasswordResetEmailSent(
        val email: String,
    ) : TouristAuthResult

    data object NotAuthenticated : TouristAuthResult

    data class Failure(
        val reason: TouristAuthFailureReason,
    ) : TouristAuthResult
}

enum class TouristAuthFailureReason {
    EMAIL_NOT_CONFIRMED,
    INVALID_CREDENTIALS,
    EMAIL_ALREADY_REGISTERED,
    RATE_LIMITED,
    ACCOUNT_ROLE_NOT_ALLOWED,
    MISSING_SESSION,
    SERVICE_UNAVAILABLE,
}

class TouristAuthRepository(
    private val supabaseClient: SupabaseClient,
    private val accountsApi: AccountsApi,
    private val signupConfirmationRedirectUrl: String,
    private val passwordResetRedirectUrl: String,
) {
    suspend fun restoreSession(): TouristAuthResult {
        return try {
            supabaseClient.auth.awaitInitialization()

            val accessToken =
                supabaseClient.auth.currentAccessTokenOrNull()
                    ?: return TouristAuthResult.NotAuthenticated

            resolveTouristAccount(accessToken)
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            TouristAuthResult.Failure(
                TouristAuthFailureReason.SERVICE_UNAVAILABLE
            )
        }
    }

    suspend fun signIn(
        email: String,
        password: String,
    ): TouristAuthResult {
        return try {
            supabaseClient.auth.signInWith(Email) {
                this.email = email.trim()
                this.password = password
            }

            val accessToken =
                supabaseClient.auth.currentAccessTokenOrNull()
                    ?: return TouristAuthResult.Failure(
                        TouristAuthFailureReason.MISSING_SESSION
                    )

            resolveTouristAccount(accessToken)
        } catch (exception: AuthRestException) {
            TouristAuthResult.Failure(
                when (exception.errorCode) {
                    AuthErrorCode.EmailNotConfirmed ->
                        TouristAuthFailureReason.EMAIL_NOT_CONFIRMED

                    AuthErrorCode.InvalidCredentials ->
                        TouristAuthFailureReason.INVALID_CREDENTIALS

                    AuthErrorCode.OverRequestRateLimit,
                    AuthErrorCode.OverEmailSendRateLimit ->
                        TouristAuthFailureReason.RATE_LIMITED

                    else ->
                        TouristAuthFailureReason.SERVICE_UNAVAILABLE
                }
            )
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            signOutBestEffort()
            TouristAuthResult.Failure(
                TouristAuthFailureReason.SERVICE_UNAVAILABLE
            )
        }
    }

    suspend fun signUp(
        email: String,
        password: String,
    ): TouristAuthResult {
        val normalizedEmail = email.trim()

        return try {
            supabaseClient.auth.signUpWith(
                Email,
                redirectUrl = signupConfirmationRedirectUrl,
            ) {
                this.email = normalizedEmail
                this.password = password
            }

            val accessToken =
                supabaseClient.auth.currentAccessTokenOrNull()

            if (accessToken == null) {
                TouristAuthResult.ConfirmationRequired(
                    email = normalizedEmail,
                )
            } else {
                resolveTouristAccount(accessToken)
            }
        } catch (exception: AuthRestException) {
            TouristAuthResult.Failure(
                when (exception.errorCode) {
                    AuthErrorCode.EmailExists,
                    AuthErrorCode.UserAlreadyExists ->
                        TouristAuthFailureReason.EMAIL_ALREADY_REGISTERED

                    AuthErrorCode.OverRequestRateLimit,
                    AuthErrorCode.OverEmailSendRateLimit ->
                        TouristAuthFailureReason.RATE_LIMITED

                    else ->
                        TouristAuthFailureReason.SERVICE_UNAVAILABLE
                }
            )
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            TouristAuthResult.Failure(
                TouristAuthFailureReason.SERVICE_UNAVAILABLE
            )
        } finally {
            clearCodeVerifierBestEffort()
        }
    }

    suspend fun resendSignupConfirmation(
        email: String,
    ): TouristAuthResult {
        val normalizedEmail = email.trim()

        return try {
            val response =
                supabaseClient.httpClient.postJson(
                    url =
                        supabaseClient.auth
                            .resolveUrl("resend"),
                    body =
                        buildJsonObject {
                            put(
                                "email",
                                normalizedEmail,
                            )
                            put(
                                "type",
                                "signup",
                            )
                        },
                ) {
                    url.encodedParameters.append(
                        "redirect_to",
                        signupConfirmationRedirectUrl,
                    )
                }

            when {
                response.status.isSuccess() ->
                    TouristAuthResult
                        .ConfirmationRequired(
                            email =
                                normalizedEmail,
                        )

                response.status.value == 429 ->
                    TouristAuthResult.Failure(
                        TouristAuthFailureReason
                            .RATE_LIMITED
                    )

                else ->
                    TouristAuthResult.Failure(
                        TouristAuthFailureReason
                            .SERVICE_UNAVAILABLE
                    )
            }
        } catch (
            exception:
                CancellationException
        ) {
            throw exception
        } catch (_: Exception) {
            TouristAuthResult.Failure(
                TouristAuthFailureReason
                    .SERVICE_UNAVAILABLE
            )
        }
    }

    suspend fun requestPasswordReset(
        email: String,
    ): TouristAuthResult {
        val normalizedEmail = email.trim()

        return try {
            supabaseClient.auth.resetPasswordForEmail(
                email = normalizedEmail,
                redirectUrl = passwordResetRedirectUrl,
            )

            TouristAuthResult.PasswordResetEmailSent(
                email = normalizedEmail,
            )
        } catch (exception: AuthRestException) {
            TouristAuthResult.Failure(
                when (exception.errorCode) {
                    AuthErrorCode.OverRequestRateLimit,
                    AuthErrorCode.OverEmailSendRateLimit ->
                        TouristAuthFailureReason.RATE_LIMITED

                    else ->
                        TouristAuthFailureReason.SERVICE_UNAVAILABLE
                }
            )
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            TouristAuthResult.Failure(
                TouristAuthFailureReason.SERVICE_UNAVAILABLE
            )
        } finally {
            clearCodeVerifierBestEffort()
        }
    }

    suspend fun signOut(): TouristAuthResult {
        return try {
            supabaseClient.auth.signOut()
            TouristAuthResult.NotAuthenticated
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            TouristAuthResult.Failure(
                TouristAuthFailureReason.SERVICE_UNAVAILABLE
            )
        }
    }

    private suspend fun clearCodeVerifierBestEffort() {
        try {
            supabaseClient.auth.codeVerifierCache
                .deleteCodeVerifier()
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            // Browser-owned email flows do not consume this verifier.
        }
    }

    private suspend fun signOutBestEffort() {
        try {
            supabaseClient.auth.signOut()
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: Exception) {
            // Cleanup failure must not replace the original authentication result.
        }
    }

    private suspend fun resolveTouristAccount(
        accessToken: String,
    ): TouristAuthResult {
        val account =
            accountsApi.resolveSignedInAccount(
                accessToken
            )

        if (
            account.user.role !=
                ApplicationRole.TOURIST
        ) {
            signOutBestEffort()
            return TouristAuthResult.Failure(
                TouristAuthFailureReason.ACCOUNT_ROLE_NOT_ALLOWED
            )
        }

        return TouristAuthResult.Authenticated(
            account
        )
    }
}
