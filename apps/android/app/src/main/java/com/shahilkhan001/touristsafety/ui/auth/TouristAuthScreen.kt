package com.shahilkhan001.touristsafety.ui.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.shahilkhan001.touristsafety.R
import com.shahilkhan001.touristsafety.core.auth.AuthValidation
import com.shahilkhan001.touristsafety.core.auth.PasswordRequirementState
import com.shahilkhan001.touristsafety.ui.tourist.TouristAccountUiState
import com.shahilkhan001.touristsafety.ui.tourist.TouristWorkspaceScreen

@Composable
fun TouristAuthScreen(
    uiState: TouristAuthUiState,
    accountUiState: TouristAccountUiState,
    onStartProfileEditing: () -> Unit,
    onProfileNameChanged: (String) -> Unit,
    onCancelProfileEditing: () -> Unit,
    onSaveProfile: () -> Unit,
    onSignIn: (
        email: String,
        password: String,
    ) -> Unit,
    onSignUp: (
        email: String,
        password: String,
        passwordConfirmation: String,
    ) -> Unit,
    onRequestPasswordReset:
        (email: String) -> Unit,
    onShowRegistration: () -> Unit,
    onShowWelcome: () -> Unit,
    onShowSignIn: () -> Unit,
    onShowForgotPassword: () -> Unit,
    onResendSignupConfirmation: () -> Unit,
    onChangeSignupEmail: () -> Unit,
    onChangeRecoveryEmail: () -> Unit,
    onRetrySession: () -> Unit,
    onAcknowledgeSafetyWarning: () -> Unit,
    onSignOut: () -> Unit,
) {
    Scaffold(
        modifier = Modifier.fillMaxSize(),
        containerColor =
            MaterialTheme.colorScheme.background,
    ) { innerPadding ->
        when (uiState) {
            TouristAuthUiState.Initializing -> {
                TouristWelcomeBackdrop()
            }

            TouristAuthUiState.Welcome -> {
                TouristWelcomeContent(
                    onSignIn = onShowSignIn,
                    onCreateAccount =
                        onShowRegistration,
                )
            }

            TouristAuthUiState.NotConfigured -> {
                GatewayStatusContent(
                    eyebrow = "SETUP REQUIRED",
                    title =
                        "Authentication is not configured",
                    message =
                        "This build is missing the authentication configuration required to open Tourist Safety.",
                    actionLabel = null,
                    onAction = null,
                    modifier =
                        Modifier.padding(
                            innerPadding
                        ),
                )
            }

            is TouristAuthUiState.SignedOut -> {
                AuthEntryContent(
                    state = uiState,
                    onSignIn = onSignIn,
                    onSignUp = onSignUp,
                    onRequestPasswordReset =
                        onRequestPasswordReset,
                    onShowRegistration =
                        onShowRegistration,
                    onShowWelcome =
                        onShowWelcome,
                    onShowSignIn =
                        onShowSignIn,
                    onShowForgotPassword =
                        onShowForgotPassword,
                    modifier =
                        Modifier.padding(
                            innerPadding
                        ),
                )
            }

            is TouristAuthUiState
                .AwaitingEmailConfirmation -> {
                AwaitingEmailConfirmationContent(
                    state = uiState,
                    onShowSignIn =
                        onShowSignIn,
                    onResendConfirmation =
                        onResendSignupConfirmation,
                    onChangeEmail =
                        onChangeSignupEmail,
                    modifier =
                        Modifier.padding(
                            innerPadding
                        ),
                )
            }

            is TouristAuthUiState
                .PasswordResetEmailSent -> {
                PasswordResetEmailSentContent(
                    state = uiState,
                    onShowSignIn =
                        onShowSignIn,
                    onChangeEmail =
                        onChangeRecoveryEmail,
                    modifier =
                        Modifier.padding(
                            innerPadding
                        ),
                )
            }

            is TouristAuthUiState
                .SessionUnavailable -> {
                GatewayStatusContent(
                    eyebrow = "CONNECTION ISSUE",
                    title =
                        "We could not open your account",
                    message = uiState.message,
                    actionLabel =
                        if (uiState.isRetrying) {
                            "Trying again…"
                        } else {
                            "Try again"
                        },
                    onAction =
                        if (uiState.isRetrying) {
                            null
                        } else {
                            onRetrySession
                        },
                    showProgress =
                        uiState.isRetrying,
                    modifier =
                        Modifier.padding(
                            innerPadding
                        ),
                )
            }

            is TouristAuthUiState
                .Authenticated -> {
                TouristWorkspaceContent(
                    state = uiState,
                    accountUiState =
                        accountUiState,
                    onStartProfileEditing =
                        onStartProfileEditing,
                    onProfileNameChanged =
                        onProfileNameChanged,
                    onCancelProfileEditing =
                        onCancelProfileEditing,
                    onSaveProfile =
                        onSaveProfile,
                    onAcknowledgeSafetyWarning =
                        onAcknowledgeSafetyWarning,
                    onSignOut = onSignOut,
                    modifier = Modifier,
                )
            }
        }
    }
}

@Composable
private fun AuthEntryContent(
    state: TouristAuthUiState.SignedOut,
    onSignIn: (
        email: String,
        password: String,
    ) -> Unit,
    onSignUp: (
        email: String,
        password: String,
        passwordConfirmation: String,
    ) -> Unit,
    onRequestPasswordReset:
        (email: String) -> Unit,
    onShowRegistration: () -> Unit,
    onShowWelcome: () -> Unit,
    onShowSignIn: () -> Unit,
    onShowForgotPassword: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var email by
        rememberSaveable {
            mutableStateOf("")
        }
    var password by
        rememberSaveable {
            mutableStateOf("")
        }
    var confirmation by
        rememberSaveable {
            mutableStateOf("")
        }
    var passwordVisible by
        rememberSaveable {
            mutableStateOf(false)
        }
    var confirmationVisible by
        rememberSaveable {
            mutableStateOf(false)
        }

    val mode = state.mode

    val emailSuggestion =
        AuthValidation
            .suggestCommonEmailAddress(
                email
            )

    val passwordRequirements =
        AuthValidation
            .passwordRequirementStates(
                password
            )

    val showPasswordRequirements =
        mode == AuthEntryMode.REGISTER &&
            password.isNotEmpty() &&
            passwordRequirements.any {
                !it.met
            }

    val eyebrow =
        when (mode) {
            AuthEntryMode.SIGN_IN ->
                "WELCOME BACK"

            AuthEntryMode.REGISTER ->
                "NEW TOURIST"

            AuthEntryMode.FORGOT_PASSWORD ->
                "ACCOUNT RECOVERY"
        }

    val title =
        when (mode) {
            AuthEntryMode.SIGN_IN ->
                "Sign in securely"

            AuthEntryMode.REGISTER ->
                "Create your account"

            AuthEntryMode.FORGOT_PASSWORD ->
                "Reset your password"
        }

    val description =
        when (mode) {
            AuthEntryMode.SIGN_IN ->
                "Access your Tourist Safety workspace and continue your journey."

            AuthEntryMode.REGISTER ->
                "Create a Tourist account, verify your email, then sign in securely."

            AuthEntryMode.FORGOT_PASSWORD ->
                "Enter your email and we’ll send browser-based reset instructions if an account exists."
        }

    GatewayPage(
        modifier = modifier,
    ) {
        GatewayBrandHeader(
            onBack =
                if (
                    mode ==
                        AuthEntryMode.SIGN_IN
                ) {
                    onShowWelcome
                } else {
                    onShowSignIn
                },
            backLabel =
                if (
                    mode ==
                        AuthEntryMode.SIGN_IN
                ) {
                    "Welcome"
                } else {
                    "Sign in"
                },
        )

        Spacer(
            modifier =
                Modifier.height(28.dp)
        )

        Text(
            text = eyebrow,
            style =
                MaterialTheme.typography
                    .labelLarge,
            color =
                MaterialTheme.colorScheme
                    .secondary,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp)
        )

        Text(
            text = title,
            style =
                MaterialTheme.typography
                    .headlineLarge,
            color =
                MaterialTheme.colorScheme
                    .onBackground,
        )

        Spacer(
            modifier =
                Modifier.height(10.dp)
        )

        Text(
            text = description,
            style =
                MaterialTheme.typography
                    .bodyLarge,
            color =
                MaterialTheme.colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(24.dp)
        )

        Surface(
            modifier =
                Modifier.fillMaxWidth(),
            shape =
                MaterialTheme.shapes
                    .extraLarge,
            color =
                MaterialTheme.colorScheme
                    .surface,
            tonalElevation = 2.dp,
        ) {
            Column(
                modifier =
                    Modifier.padding(20.dp),
            ) {
                GatewayTextField(
                    value = email,
                    onValueChange = {
                        email = it
                    },
                    label = "Email address",
                    enabled =
                        !state.isSubmitting,
                    keyboardType =
                        KeyboardType.Email,
                )

                if (emailSuggestion != null) {
                    Spacer(
                        modifier =
                            Modifier.height(10.dp)
                    )

                    EmailSuggestionCard(
                        suggestion =
                            emailSuggestion,
                        enabled =
                            !state.isSubmitting,
                        onUseSuggestion = {
                            email =
                                emailSuggestion
                        },
                    )
                }

                if (
                    mode !=
                        AuthEntryMode
                            .FORGOT_PASSWORD
                ) {
                    Spacer(
                        modifier =
                            Modifier.height(14.dp)
                    )

                    GatewayPasswordField(
                        value = password,
                        onValueChange = {
                            password = it
                        },
                        label = "Password",
                        visible =
                            passwordVisible,
                        onToggleVisibility = {
                            passwordVisible =
                                !passwordVisible
                        },
                        enabled =
                            !state.isSubmitting,
                    )
                }

                if (
                    mode ==
                        AuthEntryMode.SIGN_IN
                ) {
                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),
                        horizontalArrangement =
                            Arrangement.End,
                    ) {
                        TextButton(
                            onClick =
                                onShowForgotPassword,
                            enabled =
                                !state.isSubmitting,
                        ) {
                            Text(
                                "Forgot password?"
                            )
                        }
                    }
                }

                if (
                    mode ==
                        AuthEntryMode.REGISTER
                ) {
                    if (
                        showPasswordRequirements
                    ) {
                        Spacer(
                            modifier =
                                Modifier.height(12.dp)
                        )

                        PasswordRequirementsCard(
                            requirements =
                                passwordRequirements,
                        )
                    }

                    Spacer(
                        modifier =
                            Modifier.height(14.dp)
                    )

                    GatewayPasswordField(
                        value = confirmation,
                        onValueChange = {
                            confirmation = it
                        },
                        label =
                            "Confirm password",
                        visible =
                            confirmationVisible,
                        onToggleVisibility = {
                            confirmationVisible =
                                !confirmationVisible
                        },
                        enabled =
                            !state.isSubmitting,
                    )
                }

                state.message?.let {
                    message ->
                    Spacer(
                        modifier =
                            Modifier.height(14.dp)
                    )

                    GatewayNotice(
                        message = message,
                        isError = true,
                    )
                }

                Spacer(
                    modifier =
                        Modifier.height(20.dp)
                )

                Button(
                    onClick = {
                        when (mode) {
                            AuthEntryMode.SIGN_IN ->
                                onSignIn(
                                    email,
                                    password,
                                )

                            AuthEntryMode.REGISTER ->
                                onSignUp(
                                    email,
                                    password,
                                    confirmation,
                                )

                            AuthEntryMode
                                .FORGOT_PASSWORD ->
                                onRequestPasswordReset(
                                    email
                                )
                        }
                    },
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .height(56.dp),
                    enabled =
                        !state.isSubmitting,
                    shape =
                        MaterialTheme.shapes
                            .medium,
                ) {
                    if (state.isSubmitting) {
                        CircularProgressIndicator(
                            modifier =
                                Modifier.size(
                                    22.dp
                                ),
                            strokeWidth = 2.dp,
                        )
                    } else {
                        Text(
                            text =
                                when (mode) {
                                    AuthEntryMode
                                        .SIGN_IN ->
                                        "Sign in"

                                    AuthEntryMode
                                        .REGISTER ->
                                        "Create account"

                                    AuthEntryMode
                                        .FORGOT_PASSWORD ->
                                        "Send reset instructions"
                                },
                            style =
                                MaterialTheme
                                    .typography
                                    .titleMedium,
                        )
                    }
                }

                Spacer(
                    modifier =
                        Modifier.height(8.dp)
                )

                TextButton(
                    onClick = {
                        when (mode) {
                            AuthEntryMode.SIGN_IN ->
                                onShowRegistration()

                            AuthEntryMode.REGISTER,
                            AuthEntryMode
                                .FORGOT_PASSWORD ->
                                onShowSignIn()
                        }
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                    enabled =
                        !state.isSubmitting,
                ) {
                    Text(
                        text =
                            when (mode) {
                                AuthEntryMode
                                    .SIGN_IN ->
                                    "New here? Create an account"

                                AuthEntryMode
                                    .REGISTER ->
                                    "Already have an account? Sign in"

                                AuthEntryMode
                                    .FORGOT_PASSWORD ->
                                    "Remembered your password? Sign in"
                            }
                    )
                }
            }
        }

        Spacer(
            modifier =
                Modifier.height(22.dp)
        )

        SafetyFooter()
    }
}

@Composable
private fun AwaitingEmailConfirmationContent(
    state:
        TouristAuthUiState
            .AwaitingEmailConfirmation,
    onShowSignIn: () -> Unit,
    onResendConfirmation: () -> Unit,
    onChangeEmail: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GatewayStatusContent(
        eyebrow = "EMAIL VERIFICATION",
        title = "Check your inbox",
        message =
            "If verification is required, an email will be sent to:",
        emphasizedText = state.email,
        supportingText =
            "Check your inbox and spam folder.",
        actionLabel = "Sign in",
        onAction = onShowSignIn,
        useCardLayout = true,
        secondaryContent = {
            val resendLabel =
                when {
                    state.isResending ->
                        "Requesting another email…"

                    state.resendSecondsRemaining >
                        0 ->
                        "Resend available in ${state.resendSecondsRemaining}s"

                    else ->
                        "Resend confirmation email"
                }

            TextButton(
                onClick =
                    onResendConfirmation,
                enabled =
                    !state.isResending &&
                        state
                            .resendSecondsRemaining ==
                        0,
            ) {
                Text(resendLabel)
            }

            TextButton(
                onClick = onChangeEmail,
            ) {
                Text(
                    "Wrong email? Change it"
                )
            }

            state.resendMessage?.let {
                GatewayNotice(
                    message = it,
                    isError = false,
                )
            }
        },
        modifier = modifier,
    )
}

@Composable
private fun PasswordResetEmailSentContent(
    state:
        TouristAuthUiState
            .PasswordResetEmailSent,
    onShowSignIn: () -> Unit,
    onChangeEmail: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GatewayStatusContent(
        eyebrow = "PASSWORD RECOVERY",
        title = "Check your inbox",
        message =
            "If an account exists, reset instructions will be sent to:",
        emphasizedText = state.email,
        supportingText =
            "Check your inbox and spam folder.",
        actionLabel = "Sign in",
        onAction = onShowSignIn,
        useCardLayout = true,
        secondaryContent = {
            TextButton(
                onClick = onChangeEmail,
            ) {
                Text(
                    "Wrong email? Change it"
                )
            }
        },
        modifier = modifier,
    )
}

@Composable
private fun GatewayPage(
    modifier: Modifier = Modifier,
    content:
        @Composable ColumnScope.() -> Unit,
) {
    BoxWithConstraints(
        modifier =
            modifier
                .fillMaxSize()
                .background(
                    MaterialTheme.colorScheme
                        .background
                ),
        contentAlignment =
            Alignment.TopCenter,
    ) {
        Box(
            modifier =
                Modifier
                    .size(240.dp)
                    .offset(
                        x = 165.dp,
                        y = (-115).dp,
                    )
                    .background(
                        color =
                            MaterialTheme
                                .colorScheme
                                .primaryContainer
                                .copy(alpha = 0.52f),
                        shape = CircleShape,
                    ),
        )

        Box(
            modifier =
                Modifier
                    .size(150.dp)
                    .offset(
                        x = (-145).dp,
                        y = 330.dp,
                    )
                    .background(
                        color =
                            MaterialTheme
                                .colorScheme
                                .secondaryContainer
                                .copy(alpha = 0.45f),
                        shape = CircleShape,
                    ),
        )

        val horizontalPadding =
            if (maxWidth >= 600.dp) {
                40.dp
            } else {
                20.dp
            }

        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .widthIn(max = 560.dp)
                    .safeDrawingPadding()
                    .imePadding()
                    .verticalScroll(
                        rememberScrollState()
                    )
                    .padding(
                        horizontal =
                            horizontalPadding,
                        vertical = 18.dp,
                    ),
            content = content,
        )
    }
}

@Composable
private fun GatewayBrandHeader(
    onBack: () -> Unit,
    backLabel: String,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),
        horizontalArrangement =
            Arrangement.SpaceBetween,
        verticalAlignment =
            Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            Surface(
                modifier =
                    Modifier.size(42.dp),
                shape = CircleShape,
                color =
                    MaterialTheme.colorScheme
                        .primaryContainer,
                contentColor =
                    MaterialTheme.colorScheme
                        .onPrimaryContainer,
            ) {
                Box(
                    contentAlignment =
                        Alignment.Center,
                ) {
                    Text(
                        text = "TS",
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                    )
                }
            }

            Column(
                modifier =
                    Modifier.padding(
                        start = 10.dp
                    )
            ) {
                Text(
                    text = "Tourist Safety",
                    style =
                        MaterialTheme.typography
                            .titleMedium,
                )

                Text(
                    text =
                        "Secure tourist access",
                    style =
                        MaterialTheme.typography
                            .bodySmall,
                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }
        }

        TextButton(
            onClick = onBack,
        ) {
            Text(backLabel)
        }
    }
}

@Composable
private fun GatewayTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    enabled: Boolean,
    keyboardType: KeyboardType,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier =
            Modifier.fillMaxWidth(),
        enabled = enabled,
        singleLine = true,
        shape =
            MaterialTheme.shapes
                .medium,
        keyboardOptions =
            KeyboardOptions(
                keyboardType =
                    keyboardType,
            ),
        label = {
            Text(label)
        },
        colors =
            OutlinedTextFieldDefaults
                .colors(
                    focusedContainerColor =
                        MaterialTheme
                            .colorScheme
                            .surfaceVariant
                            .copy(alpha = 0.34f),
                    unfocusedContainerColor =
                        MaterialTheme
                            .colorScheme
                            .surfaceVariant
                            .copy(alpha = 0.22f),
                ),
    )
}

@Composable
private fun GatewayPasswordField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    visible: Boolean,
    onToggleVisibility: () -> Unit,
    enabled: Boolean,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier =
            Modifier.fillMaxWidth(),
        enabled = enabled,
        singleLine = true,
        shape =
            MaterialTheme.shapes
                .medium,
        visualTransformation =
            if (visible) {
                VisualTransformation.None
            } else {
                PasswordVisualTransformation()
            },
        keyboardOptions =
            KeyboardOptions(
                keyboardType =
                    KeyboardType.Password,
            ),
        label = {
            Text(label)
        },
        trailingIcon = {
            androidx.compose.material3.IconButton(
                onClick =
                    onToggleVisibility,
                enabled = enabled,
            ) {
                androidx.compose.material3.Icon(
                    painter =
                        painterResource(
                            id =
                                if (visible) {
                                    R.drawable
                                        .ic_visibility_off
                                } else {
                                    R.drawable
                                        .ic_visibility
                                },
                        ),
                    contentDescription =
                        if (visible) {
                            "Hide password"
                        } else {
                            "Show password"
                        },
                )
            }
        },
        colors =
            OutlinedTextFieldDefaults
                .colors(
                    focusedContainerColor =
                        MaterialTheme
                            .colorScheme
                            .surfaceVariant
                            .copy(alpha = 0.34f),
                    unfocusedContainerColor =
                        MaterialTheme
                            .colorScheme
                            .surfaceVariant
                            .copy(alpha = 0.22f),
                ),
    )
}

@Composable
private fun EmailSuggestionCard(
    suggestion: String,
    enabled: Boolean,
    onUseSuggestion: () -> Unit,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),
        shape =
            MaterialTheme.shapes.small,
        color =
            MaterialTheme.colorScheme
                .secondaryContainer,
        contentColor =
            MaterialTheme.colorScheme
                .onSecondaryContainer,
    ) {
        Column(
            modifier =
                Modifier.padding(
                    horizontal = 14.dp,
                    vertical = 10.dp,
                ),
        ) {
            Text(
                text =
                    "Did you mean $suggestion?",
                style =
                    MaterialTheme.typography
                        .bodyMedium,
            )

            TextButton(
                onClick =
                    onUseSuggestion,
                enabled = enabled,
                modifier =
                    Modifier.align(
                        Alignment.End
                    ),
            ) {
                Text("Use this address")
            }
        }
    }
}

@Composable
private fun PasswordRequirementsCard(
    requirements:
        List<PasswordRequirementState>,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),
        shape =
            MaterialTheme.shapes.medium,
        color =
            MaterialTheme.colorScheme
                .surfaceVariant
                .copy(alpha = 0.55f),
    ) {
        Column(
            modifier =
                Modifier.padding(14.dp),
            verticalArrangement =
                Arrangement.spacedBy(7.dp),
        ) {
            Text(
                text =
                    "Your password needs",
                style =
                    MaterialTheme.typography
                        .labelLarge,
            )

            requirements.forEach {
                requirement ->
                Row(
                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    Surface(
                        modifier =
                            Modifier.size(
                                20.dp
                            ),
                        shape = CircleShape,
                        color =
                            if (
                                requirement.met
                            ) {
                                MaterialTheme
                                    .colorScheme
                                    .secondaryContainer
                            } else {
                                MaterialTheme
                                    .colorScheme
                                    .surface
                            },
                    ) {
                        Box(
                            contentAlignment =
                                Alignment.Center,
                        ) {
                            Text(
                                text =
                                    if (
                                        requirement.met
                                    ) {
                                        "✓"
                                    } else {
                                        "·"
                                    },
                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,
                                color =
                                    if (
                                        requirement.met
                                    ) {
                                        MaterialTheme
                                            .colorScheme
                                            .secondary
                                    } else {
                                        MaterialTheme
                                            .colorScheme
                                            .onSurfaceVariant
                                    },
                            )
                        }
                    }

                    Text(
                        text =
                            requirement.label,
                        modifier =
                            Modifier.padding(
                                start = 9.dp
                            ),
                        style =
                            MaterialTheme.typography
                                .bodySmall,
                        color =
                            MaterialTheme.colorScheme
                                .onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun GatewayNotice(
    message: String,
    isError: Boolean,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),
        shape =
            MaterialTheme.shapes.small,
        color =
            if (isError) {
                MaterialTheme.colorScheme
                    .errorContainer
            } else {
                MaterialTheme.colorScheme
                    .secondaryContainer
            },
        contentColor =
            if (isError) {
                MaterialTheme.colorScheme
                    .onErrorContainer
            } else {
                MaterialTheme.colorScheme
                    .onSecondaryContainer
            },
    ) {
        Text(
            text = message,
            modifier =
                Modifier.padding(
                    horizontal = 14.dp,
                    vertical = 11.dp,
                ),
            style =
                MaterialTheme.typography
                    .bodySmall,
        )
    }
}

@Composable
private fun GatewayStatusContent(
    eyebrow: String,
    title: String,
    message: String,
    emphasizedText: String? = null,
    supportingText: String? = null,
    actionLabel: String?,
    onAction: (() -> Unit)?,
    useCardLayout: Boolean = false,
    showProgress: Boolean = false,
    secondaryContent:
        (@Composable ColumnScope.() -> Unit)? =
        null,
    modifier: Modifier = Modifier,
) {
    GatewayPage(
        modifier = modifier,
    ) {
        GatewayBrandHeader(
            onBack = {},
            backLabel = "",
        )

        Spacer(
            modifier =
                Modifier.height(40.dp)
        )

        Surface(
            modifier =
                Modifier.size(70.dp),
            shape = CircleShape,
            color =
                MaterialTheme.colorScheme
                    .primaryContainer,
            contentColor =
                MaterialTheme.colorScheme
                    .onPrimaryContainer,
        ) {
            Box(
                contentAlignment =
                    Alignment.Center,
            ) {
                if (showProgress) {
                    CircularProgressIndicator(
                        modifier =
                            Modifier.size(
                                30.dp
                            ),
                        strokeWidth = 2.5.dp,
                    )
                } else {
                    Text(
                        text = "✓",
                        style =
                            MaterialTheme.typography
                                .headlineMedium,
                        fontWeight =
                            FontWeight.Bold,
                    )
                }
            }
        }

        Spacer(
            modifier =
                Modifier.height(24.dp)
        )

        Text(
            text = eyebrow,
            style =
                MaterialTheme.typography
                    .labelLarge,
            color =
                MaterialTheme.colorScheme
                    .secondary,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp)
        )

        Text(
            text = title,
            style =
                MaterialTheme.typography
                    .headlineLarge,
        )

        Spacer(
            modifier =
                Modifier.height(12.dp)
        )

        Text(
            text = message,
            style =
                MaterialTheme.typography
                    .bodyLarge,
            color =
                MaterialTheme.colorScheme
                    .onSurfaceVariant,
        )

        if (useCardLayout) {
            emphasizedText?.let {
                Spacer(
                    modifier =
                        Modifier.height(8.dp)
                )

                Text(
                    text = it,
                    style =
                        MaterialTheme.typography
                            .titleMedium,
                    color =
                        MaterialTheme.colorScheme
                            .onBackground,
                )
            }

            supportingText?.let {
                Spacer(
                    modifier =
                        Modifier.height(8.dp)
                )

                Text(
                    text = it,
                    style =
                        MaterialTheme.typography
                            .bodyMedium,
                    color =
                        MaterialTheme.colorScheme
                            .onSurfaceVariant,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(20.dp)
            )

            Surface(
                modifier =
                    Modifier.fillMaxWidth(),
                shape =
                    MaterialTheme.shapes
                        .extraLarge,
                color =
                    MaterialTheme.colorScheme
                        .surface,
                tonalElevation = 2.dp,
            ) {
                Column(
                    modifier =
                        Modifier.padding(20.dp),
                ) {
                    if (
                        actionLabel != null &&
                        onAction != null
                    ) {
                        Button(
                            onClick = onAction,
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .height(56.dp),
                            shape =
                                MaterialTheme.shapes
                                    .medium,
                        ) {
                            Text(
                                text = actionLabel,
                                style =
                                    MaterialTheme.typography
                                        .titleMedium,
                            )
                        }
                    }

                    secondaryContent?.let {
                        Spacer(
                            modifier =
                                Modifier.height(8.dp)
                        )

                        Column(
                            modifier =
                                Modifier.fillMaxWidth(),
                            horizontalAlignment =
                                Alignment.CenterHorizontally,
                            content = it,
                        )
                    }
                }
            }
        } else {
            emphasizedText?.let {
                Spacer(
                    modifier =
                        Modifier.height(8.dp)
                )

                Surface(
                    shape =
                        MaterialTheme.shapes.small,
                    color =
                        MaterialTheme.colorScheme
                            .surfaceVariant,
                ) {
                    Text(
                        text = it,
                        modifier =
                            Modifier.padding(
                                horizontal = 14.dp,
                                vertical = 10.dp,
                            ),
                        style =
                            MaterialTheme.typography
                                .titleMedium,
                    )
                }
            }

            supportingText?.let {
                Spacer(
                    modifier =
                        Modifier.height(14.dp)
                )

                Text(
                    text = it,
                    style =
                        MaterialTheme.typography
                            .bodyMedium,
                    color =
                        MaterialTheme.colorScheme
                            .onSurfaceVariant,
                )
            }

            if (
                actionLabel != null &&
                onAction != null
            ) {
                Spacer(
                    modifier =
                        Modifier.height(22.dp)
                )

                OutlinedButton(
                    onClick = onAction,
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .height(54.dp),
                    shape =
                        MaterialTheme.shapes
                            .medium,
                ) {
                    Text(actionLabel)
                }
            }

            secondaryContent?.let {
                Spacer(
                    modifier =
                        Modifier.height(8.dp)
                )

                Column(
                    modifier =
                        Modifier.fillMaxWidth(),
                    horizontalAlignment =
                        Alignment.CenterHorizontally,
                    content = it,
                )
            }
        }

        Spacer(
            modifier =
                Modifier.height(24.dp)
        )

        SafetyFooter()
    }
}

@Composable
private fun SafetyFooter() {
    Text(
        text =
            "Tourist Safety supports monitoring and coordination. It does not replace police, medical, fire, rescue, or other emergency authorities.",
        modifier =
            Modifier.fillMaxWidth(),
        style =
            MaterialTheme.typography
                .bodySmall,
        color =
            MaterialTheme.colorScheme
                .onSurfaceVariant,
        textAlign = TextAlign.Center,
    )
}

@Composable
private fun TouristWorkspaceContent(
    state:
        TouristAuthUiState.Authenticated,
    accountUiState: TouristAccountUiState,
    onStartProfileEditing: () -> Unit,
    onProfileNameChanged: (String) -> Unit,
    onCancelProfileEditing: () -> Unit,
    onSaveProfile: () -> Unit,
    onAcknowledgeSafetyWarning: () -> Unit,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier,
) {
    TouristWorkspaceScreen(
        account = state.account,
        accountUiState = accountUiState,
        isSigningOut =
            state.isSigningOut,
        onStartProfileEditing =
            onStartProfileEditing,
        onProfileNameChanged =
            onProfileNameChanged,
        onCancelProfileEditing =
            onCancelProfileEditing,
        onSaveProfile = onSaveProfile,
        onSignOut = onSignOut,
        modifier = modifier,
    )

    if (
        !state.safetyWarningAcknowledged
    ) {
        SafetyResponsibleUseDialog(
            onAcknowledge =
                onAcknowledgeSafetyWarning,
        )
    }
}

@Composable
private fun SafetyResponsibleUseDialog(
    onAcknowledge: () -> Unit,
) {
    var acknowledged by
        remember {
            mutableStateOf(false)
        }

    val panelBackground =
        Color(0xFFF6F8FC)
    val headerBackground =
        Color(0xFF10233B)
    val headerSecondary =
        Color(0xFFB9C7D8)
    val bodyPrimary =
        Color(0xFF172235)
    val bodySecondary =
        Color(0xFF566477)
    val cautionBackground =
        Color(0xFFFFF2D6)
    val cautionForeground =
        Color(0xFF765319)
    val primaryAction =
        Color(0xFF1D5FEA)

    Dialog(
        onDismissRequest = {},
        properties =
            DialogProperties(
                dismissOnBackPress = false,
                dismissOnClickOutside = false,
                usePlatformDefaultWidth = false,
            ),
    ) {
        Box(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp),
            contentAlignment =
                Alignment.Center,
        ) {
            Surface(
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .widthIn(max = 430.dp),
                shape =
                    RoundedCornerShape(20.dp),
                color = panelBackground,
                tonalElevation = 8.dp,
            ) {
                Column(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .verticalScroll(
                                rememberScrollState()
                            ),
                ) {
                    Column(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .background(
                                    headerBackground
                                )
                                .padding(
                                    horizontal = 24.dp,
                                    vertical = 18.dp,
                                ),
                    ) {
                        Surface(
                            modifier =
                                Modifier.size(36.dp),
                            shape = CircleShape,
                            color =
                                Color(0xFFF5C763),
                        ) {
                            Box(
                                contentAlignment =
                                    Alignment.Center,
                            ) {
                                Text(
                                    text = "!",
                                    style =
                                        MaterialTheme
                                            .typography
                                            .titleLarge,
                                    fontWeight =
                                        FontWeight.Bold,
                                    color =
                                        Color(0xFF3A2A08),
                                )
                            }
                        }

                        Spacer(
                            modifier =
                                Modifier.height(12.dp)
                        )

                        Text(
                            text =
                                "Before you continue",
                            style =
                                MaterialTheme
                                    .typography
                                    .labelLarge,
                            color =
                                Color(0xFFF5C763),
                            fontWeight =
                                FontWeight.SemiBold,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(6.dp)
                        )

                        Text(
                            text =
                                "Safety & responsible use",
                            style =
                                MaterialTheme
                                    .typography
                                    .headlineSmall,
                            color = Color.White,
                            fontWeight =
                                FontWeight.SemiBold,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(8.dp)
                        )

                        Text(
                            text =
                                "A quick safety check before you enter your Tourist workspace.",
                            style =
                                MaterialTheme
                                    .typography
                                    .bodyMedium,
                            color = headerSecondary,
                        )
                    }

                    Column(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .padding(18.dp),
                    ) {
                        Surface(
                            modifier =
                                Modifier.fillMaxWidth(),
                            shape =
                                RoundedCornerShape(
                                    14.dp
                                ),
                            color =
                                cautionBackground,
                        ) {
                            Column(
                                modifier =
                                    Modifier.padding(
                                        14.dp
                                    ),
                            ) {
                                Text(
                                    text =
                                        "Genuine safety use",
                                    style =
                                        MaterialTheme
                                            .typography
                                            .labelLarge,
                                    fontWeight =
                                        FontWeight.Bold,
                                    color =
                                        cautionForeground,
                                )

                                Spacer(
                                    modifier =
                                        Modifier.height(
                                            4.dp
                                        )
                                )

                                Text(
                                    text =
                                        "Use SOS and other safety tools only for genuine safety needs. Deliberately false or abusive use may lead to account restrictions.",
                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodyMedium,
                                    color =
                                        cautionForeground,
                                )
                            }
                        }

                        Spacer(
                            modifier =
                                Modifier.height(10.dp)
                        )

                        Surface(
                            modifier =
                                Modifier.fillMaxWidth(),
                            shape =
                                RoundedCornerShape(
                                    14.dp
                                ),
                            color =
                                cautionBackground,
                        ) {
                            Column(
                                modifier =
                                    Modifier.padding(
                                        14.dp
                                    ),
                            ) {
                                Text(
                                    text =
                                        "Emergency services",
                                    style =
                                        MaterialTheme
                                            .typography
                                            .labelLarge,
                                    fontWeight =
                                        FontWeight.Bold,
                                    color =
                                        cautionForeground,
                                )

                                Spacer(
                                    modifier =
                                        Modifier.height(
                                            4.dp
                                        )
                                )

                                Text(
                                    text =
                                        "Tourist Safety supports safety monitoring and coordination, but it does not replace police, medical, fire, rescue, or other emergency authorities.",
                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodyMedium,
                                    color =
                                        cautionForeground,
                                )
                            }
                        }

                        Spacer(
                            modifier =
                                Modifier.height(14.dp)
                        )

                        Surface(
                            modifier =
                                Modifier.fillMaxWidth(),
                            shape =
                                RoundedCornerShape(
                                    18.dp
                                ),
                            color = Color.White,
                            tonalElevation = 1.dp,
                        ) {
                            Row(
                                modifier =
                                    Modifier.padding(
                                        horizontal =
                                            14.dp,
                                        vertical =
                                            12.dp,
                                    ),
                                verticalAlignment =
                                    Alignment.CenterVertically,
                            ) {
                                Checkbox(
                                    checked =
                                        acknowledged,
                                    onCheckedChange = {
                                        acknowledged =
                                            it
                                    },
                                )

                                Text(
                                    text =
                                        "I understand how these safety features should be used.",
                                    modifier =
                                        Modifier.padding(
                                            start = 6.dp
                                        ),
                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodyMedium,
                                    color = bodyPrimary,
                                    fontWeight =
                                        FontWeight.Medium,
                                )
                            }
                        }

                        Spacer(
                            modifier =
                                Modifier.height(14.dp)
                        )

                        Button(
                            onClick =
                                onAcknowledge,
                            enabled = acknowledged,
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .height(56.dp),
                            shape =
                                RoundedCornerShape(
                                    18.dp
                                ),
                            colors =
                                ButtonDefaults
                                    .buttonColors(
                                        containerColor =
                                            primaryAction,
                                        contentColor =
                                            Color.White,
                                        disabledContainerColor =
                                            Color(
                                                0xFFD9DFE9
                                            ),
                                        disabledContentColor =
                                            Color(
                                                0xFF7D8794
                                            ),
                                    ),
                        ) {
                            Text(
                                text =
                                    "Continue to Tourist Safety",
                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }

                    }
                }
            }
        }
    }
}
