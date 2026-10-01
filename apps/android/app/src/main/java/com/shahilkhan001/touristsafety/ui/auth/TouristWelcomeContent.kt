package com.shahilkhan001.touristsafety.ui.auth

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.shahilkhan001.touristsafety.R

@Composable
internal fun TouristWelcomeBackdrop(
    modifier: Modifier = Modifier,
) {
    Image(
        painter =
            painterResource(
                id =
                    R.drawable
                        .tourist_safety_splash
            ),
        contentDescription = null,
        modifier =
            modifier.fillMaxSize(),
        contentScale =
            ContentScale.Crop,
    )
}

@Composable
internal fun TouristWelcomeContent(
    onSignIn: () -> Unit,
    onCreateAccount: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier =
            modifier.fillMaxSize(),
    ) {
        TouristWelcomeBackdrop()

        Column(
            modifier =
                Modifier
                    .fillMaxSize()
                    .safeDrawingPadding()
                    .padding(
                        horizontal = 24.dp,
                        vertical = 18.dp,
                    ),
        ) {
            Row(
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                SafetyMark(
                    modifier =
                        Modifier.size(52.dp)
                )

                Column(
                    modifier =
                        Modifier.padding(
                            start = 12.dp
                        )
                ) {
                    Text(
                        text = "TOURIST SAFETY",
                        style =
                            MaterialTheme.typography
                                .labelLarge,
                        color = Color.White,
                        fontWeight =
                            FontWeight.SemiBold,
                    )

                    Text(
                        text = "Android",
                        style =
                            MaterialTheme.typography
                                .bodySmall,
                        color =
                            Color.White.copy(
                                alpha = 0.78f
                            ),
                    )
                }
            }

            Spacer(
                modifier =
                    Modifier.height(28.dp)
            )

            Surface(
                shape =
                    RoundedCornerShape(50),
                color =
                    Color(0xCC0E7563),
                contentColor =
                    Color(0xFFE7FFF8),
            ) {
                Text(
                    text = "TOURIST ACCESS",
                    modifier =
                        Modifier.padding(
                            horizontal = 14.dp,
                            vertical = 7.dp,
                        ),
                    style =
                        MaterialTheme.typography
                            .labelLarge,
                    fontWeight =
                        FontWeight.SemiBold,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(20.dp)
            )

            Text(
                text =
                    "Travel with\nconfidence.",
                style =
                    MaterialTheme.typography
                        .displaySmall,
                color = Color.White,
                fontWeight =
                    FontWeight.Bold,
            )

            Spacer(
                modifier =
                    Modifier.height(14.dp)
            )

            Text(
                text =
                    "A focused safety workspace for tourists, built for monitored journeys, SOS reporting, and incident coordination.",
                style =
                    MaterialTheme.typography
                        .bodyLarge,
                color =
                    Color.White.copy(
                        alpha = 0.90f
                    ),
            )

            Spacer(
                modifier =
                    Modifier.weight(1f)
            )

            Button(
                onClick = onSignIn,
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                shape =
                    RoundedCornerShape(18.dp),
                colors =
                    ButtonDefaults
                        .buttonColors(
                            containerColor =
                                Color(0xFFD5D9FF),
                            contentColor =
                                Color(0xFF10172A),
                        ),
            ) {
                Text(
                    text = "Sign in",
                    style =
                        MaterialTheme.typography
                            .titleMedium,
                    fontWeight =
                        FontWeight.SemiBold,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            OutlinedButton(
                onClick = onCreateAccount,
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                shape =
                    RoundedCornerShape(18.dp),
                colors =
                    ButtonDefaults
                        .outlinedButtonColors(
                            containerColor =
                                Color.Transparent,
                            contentColor =
                                Color.White,
                        ),
            ) {
                Text(
                    text = "Create account",
                    style =
                        MaterialTheme.typography
                            .titleMedium,
                    fontWeight =
                        FontWeight.SemiBold,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(18.dp)
            )

            Text(
                text =
                    "Safety support and coordination only. This app does not replace police, medical, fire, rescue, or other emergency authorities.",
                modifier =
                    Modifier.fillMaxWidth(),
                style =
                    MaterialTheme.typography
                        .bodySmall,
                color =
                    Color.White.copy(
                        alpha = 0.76f
                    ),
                textAlign =
                    TextAlign.Center,
            )
        }
    }
}

@Composable
private fun SafetyMark(
    modifier: Modifier = Modifier,
) {
    val shield =
        Color(0xFFD8DDFF)
    val accent =
        Color(0xFF65D7BF)
    val center =
        Color(0xFF10233B)

    Canvas(
        modifier = modifier,
    ) {
        val w = size.width
        val h = size.height

        val shieldPath =
            Path().apply {
                moveTo(
                    w * 0.5f,
                    h * 0.05f
                )
                lineTo(
                    w * 0.88f,
                    h * 0.20f
                )
                lineTo(
                    w * 0.88f,
                    h * 0.50f
                )
                cubicTo(
                    w * 0.88f,
                    h * 0.76f,
                    w * 0.70f,
                    h * 0.92f,
                    w * 0.50f,
                    h * 0.99f,
                )
                cubicTo(
                    w * 0.30f,
                    h * 0.92f,
                    w * 0.12f,
                    h * 0.76f,
                    w * 0.12f,
                    h * 0.50f,
                )
                lineTo(
                    w * 0.12f,
                    h * 0.20f
                )
                close()
            }

        drawPath(
            path = shieldPath,
            color = shield,
        )

        drawCircle(
            color = center,
            radius = w * 0.21f,
            center =
                Offset(
                    x = w * 0.5f,
                    y = h * 0.45f,
                ),
        )

        drawCircle(
            color = accent,
            radius = w * 0.105f,
            center =
                Offset(
                    x = w * 0.5f,
                    y = h * 0.45f,
                ),
        )

        drawCircle(
            color = accent,
            radius = w * 0.31f,
            center =
                Offset(
                    x = w * 0.5f,
                    y = h * 0.45f,
                ),
            style =
                Stroke(
                    width = w * 0.035f
                ),
            alpha = 0.40f,
        )
    }
}
