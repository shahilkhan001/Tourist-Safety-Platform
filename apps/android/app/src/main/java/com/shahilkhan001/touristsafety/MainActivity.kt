package com.shahilkhan001.touristsafety

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.shahilkhan001.touristsafety.ui.auth.TouristAuthScreen
import com.shahilkhan001.touristsafety.ui.auth.TouristAuthViewModel
import com.shahilkhan001.touristsafety.ui.auth.TouristAuthViewModelFactory
import com.shahilkhan001.touristsafety.ui.theme.TouristSafetyTheme
import com.shahilkhan001.touristsafety.ui.tourist.TouristAccountViewModelFactory
import com.shahilkhan001.touristsafety.ui.tourist.TouristAccountViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(
        savedInstanceState: Bundle?,
    ) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val container =
            (application as
                TouristSafetyApplication)
                .container

        setContent {
            TouristSafetyTheme {
                val authViewModel:
                    TouristAuthViewModel =
                    viewModel(
                        factory =
                            TouristAuthViewModelFactory(
                                repository =
                                    container
                                        .touristAuthRepository,
                                safetyWarningAcknowledgementStore =
                                    container
                                        .safetyWarningAcknowledgementStore,
                            )
                    )

                val uiState by
                    authViewModel.uiState
                        .collectAsStateWithLifecycle()

                val accountViewModel:
                    TouristAccountViewModel =
                    viewModel(
                        factory =
                            TouristAccountViewModelFactory(
                                repository =
                                    container
                                        .touristAccountRepository,
                            )
                    )

                val accountUiState by
                    accountViewModel.uiState
                        .collectAsStateWithLifecycle()

                LaunchedEffect(uiState) {
                    val authenticated =
                        uiState as?
                            com.shahilkhan001
                                .touristsafety
                                .ui.auth
                                .TouristAuthUiState
                                .Authenticated

                    if (authenticated == null) {
                        accountViewModel
                            .clearAuthenticatedAccount()
                    } else {
                        accountViewModel
                            .bindAuthenticatedAccount(
                                authenticated.account
                            )
                    }
                }

                TouristAuthScreen(
                    uiState = uiState,
                    accountUiState =
                        accountUiState,
                    onStartProfileEditing =
                        accountViewModel::
                            startProfileEditing,
                    onProfileNameChanged =
                        accountViewModel::
                            changeProfileName,
                    onCancelProfileEditing =
                        accountViewModel::
                            cancelProfileEditing,
                    onSaveProfile =
                        accountViewModel::
                            saveProfile,
                    onSignIn =
                        authViewModel::signIn,
                    onSignUp =
                        authViewModel::signUp,
                    onRequestPasswordReset =
                        authViewModel::
                            requestPasswordReset,
                    onShowRegistration =
                        authViewModel::
                            showRegistration,
                    onShowWelcome =
                        authViewModel::
                            showWelcome,
                    onShowSignIn =
                        authViewModel::
                            showSignIn,
                    onShowForgotPassword =
                        authViewModel::
                            showForgotPassword,
                    onResendSignupConfirmation =
                        authViewModel::
                            resendSignupConfirmation,
                    onChangeSignupEmail =
                        authViewModel::
                            changeSignupEmail,
                    onChangeRecoveryEmail =
                        authViewModel::
                            changeRecoveryEmail,
                    onRetrySession =
                        authViewModel::
                            retrySession,
                    onAcknowledgeSafetyWarning =
                        authViewModel::
                            acknowledgeSafetyWarning,
                    onSignOut =
                        authViewModel::signOut,
                )
            }
        }
    }
}
