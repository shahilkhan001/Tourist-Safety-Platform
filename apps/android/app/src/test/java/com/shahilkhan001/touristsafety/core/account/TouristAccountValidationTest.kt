package com.shahilkhan001.touristsafety.core.account

import com.google.i18n.phonenumbers.PhoneNumberUtil
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TouristAccountValidationTest {
    @Test
    fun profileNameIsTrimmedAndBlankBecomesNull() {
        assertEquals(
            "Shahil Khan",
            TouristAccountValidation
                .normalizedProfileName(
                    "  Shahil Khan  "
                ),
        )

        assertNull(
            TouristAccountValidation
                .normalizedProfileName("   ")
        )
    }

    @Test
    fun profileNameMatchesWebLengthLimit() {
        assertNull(
            TouristAccountValidation
                .profileValidationMessage(
                    "a".repeat(160)
                )
        )

        assertEquals(
            "Full name must be 160 characters or fewer.",
            TouristAccountValidation
                .profileValidationMessage(
                    "a".repeat(161)
                ),
        )
    }

    @Test
    fun emergencyContactValidationMatchesWebOrder() {
        val base =
            validEmergencyContactInput()

        assertEquals(
            "Contact name is required.",
            TouristAccountValidation
                .emergencyContactValidationMessage(
                    base.copy(name = "   ")
                ),
        )

        assertEquals(
            "Contact name must be 160 characters or fewer.",
            TouristAccountValidation
                .emergencyContactValidationMessage(
                    base.copy(
                        name = "a".repeat(161)
                    )
                ),
        )

        assertEquals(
            "Relationship must be 80 characters or fewer.",
            TouristAccountValidation
                .emergencyContactValidationMessage(
                    base.copy(
                        relationship =
                            "a".repeat(81)
                    )
                ),
        )

        assertEquals(
            "Mobile number is required.",
            TouristAccountValidation
                .emergencyContactValidationMessage(
                    base.copy(
                        phoneNumber = "   "
                    )
                ),
        )

        assertEquals(
            "Enter a valid mobile number for the selected country.",
            TouristAccountValidation
                .emergencyContactValidationMessage(
                    base.copy(
                        phoneNumber = "123"
                    )
                ),
        )

        assertEquals(
            "Email address must be 320 characters or fewer.",
            TouristAccountValidation
                .emergencyContactValidationMessage(
                    base.copy(
                        email = "a".repeat(321)
                    )
                ),
        )
    }

    @Test
    fun validContactIsNormalizedForApiPersistence() {
        val input =
            validEmergencyContactInput()
                .copy(
                    name = "  Trusted Person  ",
                    relationship = "  Friend  ",
                    email = "  trusted@example.com  ",
                )

        val normalized =
            TouristAccountValidation
                .normalizeEmergencyContact(input)

        requireNotNull(normalized)

        assertEquals(
            "Trusted Person",
            normalized.name,
        )
        assertEquals(
            "Friend",
            normalized.relationship,
        )
        assertEquals(
            "trusted@example.com",
            normalized.email,
        )
        assertTrue(
            normalized.phoneNumber
                .startsWith("+")
        )
    }

    @Test
    fun blankOptionalContactFieldsBecomeNull() {
        val normalized =
            TouristAccountValidation
                .normalizeEmergencyContact(
                    validEmergencyContactInput()
                        .copy(
                            relationship = " ",
                            email = " ",
                        )
                )

        requireNotNull(normalized)

        assertNull(normalized.relationship)
        assertNull(normalized.email)
    }

    private fun validEmergencyContactInput():
        EmergencyContactInput {
        val phoneUtil =
            PhoneNumberUtil.getInstance()

        val example =
            requireNotNull(
                phoneUtil.getExampleNumberForType(
                    "IN",
                    PhoneNumberUtil.PhoneNumberType.MOBILE,
                )
            )

        val national =
            phoneUtil.format(
                example,
                PhoneNumberUtil.PhoneNumberFormat.NATIONAL,
            )

        return EmergencyContactInput(
            name = "Trusted Person",
            relationship = "Friend",
            countryCode = "IN",
            phoneNumber = national,
            email = "trusted@example.com",
        )
    }
}
