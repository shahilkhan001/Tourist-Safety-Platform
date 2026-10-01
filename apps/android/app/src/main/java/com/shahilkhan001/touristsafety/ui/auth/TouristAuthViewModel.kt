package com.shahilkhan001.touristsafety.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.shahilkhan001.touristsafety.core.account.AccountView
import com.shahilkhan001.touristsafety.core.auth.AuthValidation
import com.shahilkhan001.touristsafety.core.auth.SafetyWarningAcknowledgementStore
import com.shahilkhan001.touristsafety.core.auth.TouristAuthFailureReason
import com.shahilkhan001.touristsafety.core.auth.TouristAuthRepository
import com.shahilkhan001.touristsafety.core.auth.TouristAuthResult
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

enum class AuthEntryMode {
    SIGN_IN,
    REGISTER,
    FORGOT_PASSWORD,
}

sealed interface TouristAuthUiState {
    data object Initializing : TouristAuthUiState

    data object Welcome : TouristAuthUiState

    data object NotConfigured : TouristAuthUiState

    data class SignedOut(
        val mode: AuthEntryMode =
            AuthEntryMode.SIGN_IN,
        val isSubmitting: Boolean = false,
        val message: String? = null,
    ) : TouristAuthUiState

    data class AwaitingEmailConfirmation(
        val email: String,
        val isResending: Boolean = false,
        val resendSecondsRemaining: Int = 0,
        val resendMessage: String? = null,
    ) : TouristAuthUiState

    data class PasswordResetEmailSent(
        val email: String,
    ) : TouristAuthUiState

    data class SessionUnavailable(
        val isRetrying: Boolean = false,
        val message: String =
            "Your session is available, but the application account could not be opened.",
    ) : TouristAuthUiState

    data class Authenticated(
        val account: AccountView,
        val safetyWarningAcknowledged:
            Boolean = false,
        val isSigningOut: Boolean = false,
    ) : TouristAuthUiState
}

class TouristAuthViewModel(
    private val repository:
        TouristAuthRepository?,
    private val safetyWarningAcknowledgementStore:
        SafetyWarningAcknowledgementStore,
) : ViewModel() {
    private val _uiState =
        MutableStateFlow<TouristAuthUiState>(
            TouristAuthUiState.Initializing
        )

    val uiState: StateFlow<TouristAuthUiState> =
        _uiState.asStateFlow()

    private var resendCooldownJob: Job? =
        null

    init {
        if (repository == null) {
            _uiState.value =
                TouristAuthUiState.NotConfigured
        } else {
            restoreSession()
        }
    }

    fun showWelcome() {
        val current = _uiState.value

        if (
            current is TouristAuthUiState.SignedOut &&
            !current.isSubmitting
        ) {
            _uiState.value =
                TouristAuthUiState.Welcome
        }
    }

    fun showRegistration() {
        val current = _uiState.value

        val canOpenRegistration =
            current is
                TouristAuthUiState.Welcome ||
                (
                    current is
                        TouristAuthUiState
                            .SignedOut &&
                        !current.isSubmitting
                )

        if (canOpenRegistration) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode.REGISTER,
                )
        }
    }

    fun showSignIn() {
        val current = _uiState.value

        if (
            current !is
                TouristAuthUiState.Authenticated
        ) {
            _uiState.value =
                TouristAuthUiState.SignedOut()
        }
    }

    fun showForgotPassword() {
        val current = _uiState.value

        if (
            current is
                TouristAuthUiState.SignedOut &&
            !current.isSubmitting
        ) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode.FORGOT_PASSWORD,
                )
        }
    }

    fun resendSignupConfirmation() {
        val authRepository =
            repository ?: run {
                _uiState.value =
                    TouristAuthUiState
                        .NotConfigured
                return
            }

        val current =
            _uiState.value as?
                TouristAuthUiState
                    .AwaitingEmailConfirmation
                ?: return

        if (
            current.isResending ||
            current.resendSecondsRemaining > 0
        ) {
            return
        }

        _uiState.value =
            current.copy(
                isResending = true,
                resendMessage = null,
            )

        viewModelScope.launch {
            when (
                val result =
                    authRepository
                        .resendSignupConfirmation(
                            current.email
                        )
            ) {
                is TouristAuthResult
                    .ConfirmationRequired -> {
                    val latest =
                        _uiState.value as?
                            TouristAuthUiState
                                .AwaitingEmailConfirmation

                    if (
                        latest?.email ==
                            current.email
                    ) {
                        _uiState.value =
                            latest.copy(
                                isResending =
                                    false,
                                resendMessage =
                                    "If confirmation is required, a new email will arrive shortly. Check your inbox and spam folder.",
                            )

                        startResendCooldown(
                            current.email
                        )
                    }
                }

                is TouristAuthResult.Failure -> {
                    val latest =
                        _uiState.value as?
                            TouristAuthUiState
                                .AwaitingEmailConfirmation

                    if (
                        latest?.email ==
                            current.email
                    ) {
                        _uiState.value =
                            latest.copy(
                                isResending =
                                    false,
                                resendMessage =
                                    if (
                                        result.reason ==
                                            TouristAuthFailureReason
                                                .RATE_LIMITED
                                    ) {
                                        "Please wait before requesting another confirmation email."
                                    } else {
                                        "Unable to request another confirmation email right now. Please try again later."
                                    },
                            )
                    }
                }

                is TouristAuthResult
                    .Authenticated,
                is TouristAuthResult
                    .PasswordResetEmailSent,
                TouristAuthResult
                    .NotAuthenticated -> {
                    val latest =
                        _uiState.value as?
                            TouristAuthUiState
                                .AwaitingEmailConfirmation

                    if (
                        latest?.email ==
                            current.email
                    ) {
                        _uiState.value =
                            latest.copy(
                                isResending =
                                    false,
                                resendMessage =
                                    "Unable to request another confirmation email right now. Please try again later.",
                            )
                    }
                }
            }
        }
    }

    fun changeSignupEmail() {
        if (
            _uiState.value is
                TouristAuthUiState
                    .AwaitingEmailConfirmation
        ) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode.REGISTER,
                )
        }
    }

    fun changeRecoveryEmail() {
        if (
            _uiState.value is
                TouristAuthUiState
                    .PasswordResetEmailSent
        ) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode.FORGOT_PASSWORD,
                )
        }
    }

    fun signIn(
        email: String,
        password: String,
    ) {
        val authRepository =
            repository ?: run {
                _uiState.value =
                    TouristAuthUiState
                        .NotConfigured
                return
            }

        val current = _uiState.value

        if (
            current is
                TouristAuthUiState.SignedOut &&
            current.isSubmitting
        ) {
            return
        }

        val normalizedEmail =
            email.trim()

        val validationMessage =
            AuthValidation.signInMessage(
                email = normalizedEmail,
                password = password,
            )

        if (validationMessage != null) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode.SIGN_IN,
                    message =
                        validationMessage,
                )
            return
        }

        _uiState.value =
            TouristAuthUiState.SignedOut(
                mode =
                    AuthEntryMode.SIGN_IN,
                isSubmitting = true,
            )

        viewModelScope.launch {
            applyEntryResult(
                result =
                    authRepository.signIn(
                        email =
                            normalizedEmail,
                        password = password,
                    ),
                fallbackMode =
                    AuthEntryMode.SIGN_IN,
            )
        }
    }

    fun signUp(
        email: String,
        password: String,
        passwordConfirmation: String,
    ) {
        val authRepository =
            repository ?: run {
                _uiState.value =
                    TouristAuthUiState
                        .NotConfigured
                return
            }

        val current = _uiState.value

        if (
            current is
                TouristAuthUiState.SignedOut &&
            current.isSubmitting
        ) {
            return
        }

        val normalizedEmail =
            email.trim()

        val validationMessage =
            AuthValidation.registrationMessage(
                email = normalizedEmail,
                password = password,
                confirmation =
                    passwordConfirmation,
            )

        if (validationMessage != null) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode.REGISTER,
                    message =
                        validationMessage,
                )
            return
        }

        _uiState.value =
            TouristAuthUiState.SignedOut(
                mode =
                    AuthEntryMode.REGISTER,
                isSubmitting = true,
            )

        viewModelScope.launch {
            applyEntryResult(
                result =
                    authRepository.signUp(
                        email =
                            normalizedEmail,
                        password = password,
                    ),
                fallbackMode =
                    AuthEntryMode.REGISTER,
            )
        }
    }

    fun requestPasswordReset(
        email: String,
    ) {
        val authRepository =
            repository ?: run {
                _uiState.value =
                    TouristAuthUiState
                        .NotConfigured
                return
            }

        val current = _uiState.value

        if (
            current is
                TouristAuthUiState.SignedOut &&
            current.isSubmitting
        ) {
            return
        }

        val normalizedEmail =
            email.trim()

        val validationMessage =
            AuthValidation
                .passwordResetRequestMessage(
                    normalizedEmail
                )

        if (validationMessage != null) {
            _uiState.value =
                TouristAuthUiState.SignedOut(
                    mode =
                        AuthEntryMode
                            .FORGOT_PASSWORD,
                    message =
                        validationMessage,
                )
            return
        }

        _uiState.value =
            TouristAuthUiState.SignedOut(
                mode =
                    AuthEntryMode.FORGOT_PASSWORD,
                isSubmitting = true,
            )

        viewModelScope.launch {
            applyEntryResult(
                result =
                    authRepository
                        .requestPasswordReset(
                            normalizedEmail
                        ),
                fallbackMode =
                    AuthEntryMode
                        .FORGOT_PASSWORD,
            )
        }
    }

    fun retrySession() {
        if (repository == null) {
            _uiState.value =
                TouristAuthUiState.NotConfigured
            return
        }

        val current = _uiState.value

        if (
            current is
                TouristAuthUiState
                    .SessionUnavailable &&
            current.isRetrying
        ) {
            return
        }

        _uiState.value =
            TouristAuthUiState
                .SessionUnavailable(
                    isRetrying = true,
                )

        restoreSession()
    }

    fun acknowledgeSafetyWarning() {
        val current = _uiState.value

        if (
            current !is
                TouristAuthUiState.Authenticated
        ) {
            return
        }

        _uiState.value =
            current.copy(
                safetyWarningAcknowledged =
                    true,
            )

        viewModelScope.launch {
            safetyWarningAcknowledgementStore
                .acknowledge(
                    current.account.user.id
                )
        }
    }

    fun signOut() {
        val authRepository =
            repository ?: run {
                _uiState.value =
                    TouristAuthUiState
                        .NotConfigured
                return
            }

        val current = _uiState.value

        if (
            current is
                TouristAuthUiState.Authenticated &&
            current.isSigningOut
        ) {
            return
        }

        if (
            current is
                TouristAuthUiState.Authenticated
        ) {
            _uiState.value =
                current.copy(
                    isSigningOut = true,
                )
        }

        viewModelScope.launch {
            when (
                authRepository.signOut()
            ) {
                TouristAuthResult
                    .NotAuthenticated -> {
                    safetyWarningAcknowledgementStore
                        .clear()

                    _uiState.value =
                        TouristAuthUiState
                            .Welcome
                }

                is TouristAuthResult.Failure ->
                    _uiState.value =
                        TouristAuthUiState
                            .SessionUnavailable(
                                message =
                                    "Unable to sign out right now. Please try again.",
                            )

                is TouristAuthResult
                    .Authenticated,
                is TouristAuthResult
                    .ConfirmationRequired,
                is TouristAuthResult
                    .PasswordResetEmailSent ->
                    _uiState.value =
                        TouristAuthUiState
                            .SessionUnavailable(
                                message =
                                    "The authentication session did not close as expected.",
                            )
            }
        }
    }

    private fun startResendCooldown(
        email: String,
    ) {
        resendCooldownJob?.cancel()

        resendCooldownJob =
            viewModelScope.launch {
                for (
                    secondsRemaining in
                        60 downTo 1
                ) {
                    val current =
                        _uiState.value as?
                            TouristAuthUiState
                                .AwaitingEmailConfirmation
                            ?: return@launch

                    if (
                        current.email !=
                            email
                    ) {
                        return@launch
                    }

                    _uiState.value =
                        current.copy(
                            resendSecondsRemaining =
                                secondsRemaining,
                        )

                    delay(1_000)
                }

                val current =
                    _uiState.value as?
                        TouristAuthUiState
                            .AwaitingEmailConfirmation
                        ?: return@launch

                if (current.email == email) {
                    _uiState.value =
                        current.copy(
                            resendSecondsRemaining =
                                0,
                        )
                }
            }
    }

    private fun restoreSession() {
        val authRepository =
            repository ?: return

        viewModelScope.launch {
            val result =
                authRepository
                    .restoreSession()

            when (result) {
                is TouristAuthResult
                    .Authenticated -> {
                    val acknowledged =
                        safetyWarningAcknowledgementStore
                            .isAcknowledged(
                                result.account.user.id
                            )

                    _uiState.value =
                        TouristAuthUiState
                            .Authenticated(
                                account =
                                    result.account,
                                safetyWarningAcknowledged =
                                    acknowledged,
                            )
                }

                is TouristAuthResult
                    .ConfirmationRequired,
                is TouristAuthResult
                    .PasswordResetEmailSent,
                TouristAuthResult
                    .NotAuthenticated ->
                    _uiState.value =
                        TouristAuthUiState
                            .Welcome

                is TouristAuthResult.Failure ->
                    _uiState.value =
                        when (result.reason) {
                            TouristAuthFailureReason
                                .ACCOUNT_ROLE_NOT_ALLOWED ->
                                TouristAuthUiState
                                    .SignedOut(
                                        message =
                                            "This Android application is available to Tourist accounts only.",
                                    )

                            TouristAuthFailureReason
                                .MISSING_SESSION ->
                                TouristAuthUiState
                                    .Welcome

                            else ->
                                TouristAuthUiState
                                    .SessionUnavailable()
                        }
            }
        }
    }

    private suspend fun applyEntryResult(
        result: TouristAuthResult,
        fallbackMode: AuthEntryMode,
    ) {
        _uiState.value =
            when (result) {
                is TouristAuthResult.Authenticated -> {
                    safetyWarningAcknowledgementStore
                        .clear()

                    TouristAuthUiState
                        .Authenticated(
                            account =
                                result.account,
                        )
                }

                is TouristAuthResult
                    .ConfirmationRequired ->
                    TouristAuthUiState
                        .AwaitingEmailConfirmation(
                            email =
                                result.email,
                        )

                is TouristAuthResult
                    .PasswordResetEmailSent ->
                    TouristAuthUiState
                        .PasswordResetEmailSent(
                            email =
                                result.email,
                        )

                TouristAuthResult.NotAuthenticated ->
                    TouristAuthUiState
                        .SignedOut(
                            mode =
                                fallbackMode,
                        )

                is TouristAuthResult.Failure ->
                    TouristAuthUiState
                        .SignedOut(
                            mode =
                                fallbackMode,
                            message =
                                entryFailureMessage(
                                    reason =
                                        result.reason,
                                    mode =
                                        fallbackMode,
                                ),
                        )
            }
    }

    private fun entryFailureMessage(
        reason: TouristAuthFailureReason,
        mode: AuthEntryMode,
    ): String {
        return when (reason) {
            TouristAuthFailureReason
                .EMAIL_NOT_CONFIRMED ->
                "Confirm your email address before signing in."

            TouristAuthFailureReason
                .INVALID_CREDENTIALS ->
                "Unable to sign in. Check your email and password and try again."

            TouristAuthFailureReason
                .EMAIL_ALREADY_REGISTERED ->
                "An account already exists for this email address. Sign in instead or use account recovery."

            TouristAuthFailureReason
                .RATE_LIMITED ->
                "Too many authentication requests were made. Wait a moment and try again."

            TouristAuthFailureReason
                .ACCOUNT_ROLE_NOT_ALLOWED ->
                "This Android application is available to Tourist accounts only."

            TouristAuthFailureReason
                .MISSING_SESSION ->
                "A valid authenticated session was not established."

            TouristAuthFailureReason
                .SERVICE_UNAVAILABLE ->
                when (mode) {
                    AuthEntryMode.REGISTER ->
                        "Unable to create the account right now. Check the supplied details and try again."

                    AuthEntryMode
                        .FORGOT_PASSWORD ->
                        "Unable to request a password reset right now. Please wait before trying again."

                    AuthEntryMode.SIGN_IN ->
                        "Your provider sign-in succeeded, but the application account could not be opened. Please try again or contact the platform administrator."
                }
        }
    }
}

class TouristAuthViewModelFactory(
    private val repository:
        TouristAuthRepository?,
    private val safetyWarningAcknowledgementStore:
        SafetyWarningAcknowledgementStore,
) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(
        modelClass: Class<T>,
    ): T {
        require(
            modelClass.isAssignableFrom(
                TouristAuthViewModel::class.java
            )
        ) {
            "Unsupported ViewModel class: ${modelClass.name}"
        }

        return TouristAuthViewModel(
            repository = repository,
            safetyWarningAcknowledgementStore =
                safetyWarningAcknowledgementStore,
        ) as T
    }
}
