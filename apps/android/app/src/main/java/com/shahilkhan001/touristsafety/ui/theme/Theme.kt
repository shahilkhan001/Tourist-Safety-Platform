package com.shahilkhan001.touristsafety.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val LightColorScheme =
    lightColorScheme(
        primary = IndigoPrimary,
        onPrimary = LightSurface,
        primaryContainer = IndigoContainer,
        onPrimaryContainer = ColorTokens.LightPrimaryContainerInk,
        secondary = MintSecondary,
        onSecondary = LightSurface,
        secondaryContainer = MintContainer,
        onSecondaryContainer = ColorTokens.LightSecondaryContainerInk,
        tertiary = AmberTertiary,
        onTertiary = LightSurface,
        background = LightBackground,
        onBackground = LightInk,
        surface = LightSurface,
        onSurface = LightInk,
        surfaceVariant = LightSurfaceVariant,
        onSurfaceVariant = LightMutedInk,
        outline = LightOutline,
        error = ErrorLight,
        onError = LightSurface,
    )

private val DarkColorScheme =
    darkColorScheme(
        primary = IndigoPrimaryDark,
        onPrimary = ColorTokens.DarkPrimaryInk,
        primaryContainer = IndigoContainerDark,
        onPrimaryContainer = ColorTokens.DarkPrimaryContainerInk,
        secondary = MintSecondaryDark,
        onSecondary = ColorTokens.DarkSecondaryInk,
        secondaryContainer = MintContainerDark,
        onSecondaryContainer = ColorTokens.DarkSecondaryContainerInk,
        tertiary = AmberTertiaryDark,
        onTertiary = ColorTokens.DarkTertiaryInk,
        background = DarkBackground,
        onBackground = DarkInk,
        surface = DarkSurface,
        onSurface = DarkInk,
        surfaceVariant = DarkSurfaceVariant,
        onSurfaceVariant = DarkMutedInk,
        outline = DarkOutline,
        error = ErrorDark,
        onError = ColorTokens.DarkErrorInk,
    )

private object ColorTokens {
    val LightPrimaryContainerInk = androidx.compose.ui.graphics.Color(0xFF17205F)
    val LightSecondaryContainerInk = androidx.compose.ui.graphics.Color(0xFF07382F)
    val DarkPrimaryInk = androidx.compose.ui.graphics.Color(0xFF10164B)
    val DarkPrimaryContainerInk = androidx.compose.ui.graphics.Color(0xFFE2E5FF)
    val DarkSecondaryInk = androidx.compose.ui.graphics.Color(0xFF00382F)
    val DarkSecondaryContainerInk = androidx.compose.ui.graphics.Color(0xFFB5F1E2)
    val DarkTertiaryInk = androidx.compose.ui.graphics.Color(0xFF4F2D00)
    val DarkErrorInk = androidx.compose.ui.graphics.Color(0xFF690005)
}

@Composable
fun TouristSafetyTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme =
            if (darkTheme) {
                DarkColorScheme
            } else {
                LightColorScheme
            },
        typography = Typography,
        shapes = AppShapes,
        content = content,
    )
}
