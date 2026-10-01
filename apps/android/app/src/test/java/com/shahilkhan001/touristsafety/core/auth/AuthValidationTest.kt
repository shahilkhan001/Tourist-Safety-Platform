package com.shahilkhan001.touristsafety.core.auth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AuthValidationTest {
    @Test
    fun plausibleEmailAcceptsNormalAddress() {
        assertTrue(
            AuthValidation.isPlausibleEmailAddress(
                "tourist@example.com"
            )
        )
    }

    @Test
    fun plausibleEmailRejectsMalformedAddresses() {
        val invalid =
            listOf(
                "",
                "tourist",
                "@example.com",
                "tourist@example",
                "tourist@@example.com",
                "tourist @example.com",
                "tourist@example..com",
                "tourist@-example.com",
                "tourist@example-.com",
            )

        invalid.forEach { email ->
            assertFalse(
                "Expected invalid email: $email",
                AuthValidation
                    .isPlausibleEmailAddress(
                        email
                    ),
            )
        }
    }

    @Test
    fun plausibleEmailRejectsNonAsciiDomainCharacters() {
        assertFalse(
            AuthValidation
                .isPlausibleEmailAddress(
                    "tourist@exämple.com"
                )
        )
    }

    @Test
    fun commonDomainSuggestionMatchesWebBehavior() {
        assertEquals(
            "abc@gmail.com",
            AuthValidation
                .suggestCommonEmailAddress(
                    "abc@gmial.com"
                ),
        )

        assertEquals(
            "abc@outlook.com",
            AuthValidation
                .suggestCommonEmailAddress(
                    "abc@outlok.com"
                ),
        )

        assertNull(
            AuthValidation
                .suggestCommonEmailAddress(
                    "abc@gmail.com"
                )
        )

        assertNull(
            AuthValidation
                .suggestCommonEmailAddress(
                    "abc@example.com"
                )
        )
    }

    @Test
    fun passwordRequiresAllFiveRules() {
        assertTrue(
            AuthValidation
                .passwordMeetsRequirements(
                    "StrongPass1!"
                )
        )

        val invalid =
            listOf(
                "Short1!",
                "lowercaseonly1!",
                "UPPERCASEONLY1!",
                "NoNumberHere!",
                "NoSymbolHere1",
                "Äbcdefghijk1!",
                "Abcdefghijk١!",
            )

        invalid.forEach { password ->
            assertFalse(
                "Expected invalid password: $password",
                AuthValidation
                    .passwordMeetsRequirements(
                        password
                    ),
            )
        }
    }

    @Test
    fun requirementStatesBecomeAllMetForValidPassword() {
        val requirements =
            AuthValidation
                .passwordRequirementStates(
                    "StrongPass1!"
                )

        assertEquals(
            5,
            requirements.size,
        )

        assertTrue(
            requirements.all {
                it.met
            }
        )
    }

    @Test
    fun signInRejectsStructurallyInvalidEmail() {
        assertEquals(
            "Enter a valid email address before signing in.",
            AuthValidation.signInMessage(
                email = "abc@gmial",
                password = "StrongPass1!",
            )
        )
    }

    @Test
    fun passwordResetRejectsStructurallyInvalidEmail() {
        assertEquals(
            "Enter a valid email address before requesting a password reset.",
            AuthValidation
                .passwordResetRequestMessage(
                    "abc@gmial"
                )
        )
    }

    @Test
    fun registrationAcceptsMatchingValidCredentials() {
        assertNull(
            AuthValidation.registrationMessage(
                email =
                    "tourist@example.com",
                password =
                    "StrongPass1!",
                confirmation =
                    "StrongPass1!",
            )
        )
    }

    @Test
    fun registrationRejectsPasswordMismatch() {
        assertEquals(
            "The two password entries do not match.",
            AuthValidation.registrationMessage(
                email =
                    "tourist@example.com",
                password =
                    "StrongPass1!",
                confirmation =
                    "DifferentPass2!",
            )
        )
    }
}
