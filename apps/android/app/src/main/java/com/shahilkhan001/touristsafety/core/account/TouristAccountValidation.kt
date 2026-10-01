package com.shahilkhan001.touristsafety.core.account

import com.google.i18n.phonenumbers.NumberParseException
import com.google.i18n.phonenumbers.PhoneNumberUtil
import com.google.i18n.phonenumbers.PhoneNumberUtil.PhoneNumberType
import java.util.Locale

data class EmergencyContactInput(
    val name: String,
    val relationship: String,
    val countryCode: String,
    val phoneNumber: String,
    val email: String,
)

data class NormalizedEmergencyContactInput(
    val name: String,
    val relationship: String?,
    val phoneNumber: String,
    val email: String?,
)

object TouristAccountValidation {
    private const val MAX_FULL_NAME_LENGTH = 160
    private const val MAX_CONTACT_NAME_LENGTH = 160
    private const val MAX_RELATIONSHIP_LENGTH = 80
    private const val MAX_EMAIL_LENGTH = 320

    private val phoneNumberUtil =
        PhoneNumberUtil.getInstance()

    fun normalizedProfileName(
        fullName: String,
    ): String? =
        fullName.trim().ifEmpty { null }

    fun profileValidationMessage(
        fullName: String,
    ): String? {
        val normalized =
            normalizedProfileName(fullName)

        return if (
            normalized != null &&
            normalized.length > MAX_FULL_NAME_LENGTH
        ) {
            "Full name must be 160 characters or fewer."
        } else {
            null
        }
    }

    fun emergencyContactValidationMessage(
        input: EmergencyContactInput,
    ): String? {
        val name = input.name.trim()
        val relationship =
            input.relationship.trim()
        val phoneNumber =
            input.phoneNumber.trim()
        val email = input.email.trim()

        if (name.isEmpty()) {
            return "Contact name is required."
        }

        if (name.length > MAX_CONTACT_NAME_LENGTH) {
            return "Contact name must be 160 characters or fewer."
        }

        if (
            relationship.length >
            MAX_RELATIONSHIP_LENGTH
        ) {
            return "Relationship must be 80 characters or fewer."
        }

        if (phoneNumber.isEmpty()) {
            return "Mobile number is required."
        }

        if (
            canonicalPhoneNumber(
                phoneNumber = phoneNumber,
                countryCode = input.countryCode,
            ) == null
        ) {
            return "Enter a valid mobile number for the selected country."
        }

        if (email.length > MAX_EMAIL_LENGTH) {
            return "Email address must be 320 characters or fewer."
        }

        return null
    }

    fun normalizeEmergencyContact(
        input: EmergencyContactInput,
    ): NormalizedEmergencyContactInput? {
        if (
            emergencyContactValidationMessage(input) !=
            null
        ) {
            return null
        }

        val phoneNumber =
            canonicalPhoneNumber(
                phoneNumber =
                    input.phoneNumber.trim(),
                countryCode =
                    input.countryCode,
            ) ?: return null

        return NormalizedEmergencyContactInput(
            name = input.name.trim(),
            relationship =
                input.relationship
                    .trim()
                    .ifEmpty { null },
            phoneNumber = phoneNumber,
            email =
                input.email
                    .trim()
                    .ifEmpty { null },
        )
    }

    fun canonicalPhoneNumber(
        phoneNumber: String,
        countryCode: String,
    ): String? {
        val normalizedRegion =
            countryCode
                .trim()
                .uppercase(Locale.ROOT)

        if (
            normalizedRegion.length != 2 ||
            phoneNumberUtil
                .getCountryCodeForRegion(
                    normalizedRegion
                ) == 0
        ) {
            return null
        }

        val parsed =
            try {
                phoneNumberUtil.parse(
                    phoneNumber.trim(),
                    normalizedRegion,
                )
            } catch (_: NumberParseException) {
                return null
            }

        if (!phoneNumberUtil.isValidNumber(parsed)) {
            return null
        }
        
        val type = phoneNumberUtil.getNumberType(parsed)
        if (type != PhoneNumberType.MOBILE && type != PhoneNumberType.FIXED_LINE_OR_MOBILE) {
            return null
        }

        return phoneNumberUtil.format(
            parsed,
            PhoneNumberUtil.PhoneNumberFormat.E164,
        )
    }
}
