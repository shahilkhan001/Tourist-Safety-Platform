package com.shahilkhan001.touristsafety.core.auth

data class PasswordRequirementState(
    val id: String,
    val label: String,
    val met: Boolean,
)

object AuthValidation {
    private val commonEmailDomains =
        listOf(
            "gmail.com",
            "outlook.com",
            "hotmail.com",
            "yahoo.com",
            "icloud.com",
            "proton.me",
            "protonmail.com",
        )

    fun signInMessage(
        email: String,
        password: String,
    ): String? {
        if (!isPlausibleEmailAddress(email)) {
            return "Enter a valid email address before signing in."
        }

        if (password.isBlank()) {
            return "Enter your email address and password."
        }

        return null
    }

    fun registrationMessage(
        email: String,
        password: String,
        confirmation: String,
    ): String? {
        if (!isPlausibleEmailAddress(email)) {
            return "Enter a valid email address before creating the account."
        }

        if (!passwordMeetsRequirements(password)) {
            return "Choose a password that meets all password requirements."
        }

        if (password != confirmation) {
            return "The two password entries do not match."
        }

        return null
    }

    fun passwordResetRequestMessage(
        email: String,
    ): String? =
        if (isPlausibleEmailAddress(email)) {
            null
        } else {
            "Enter a valid email address before requesting a password reset."
        }

    fun isPlausibleEmailAddress(
        value: String,
    ): Boolean {
        val email = value.trim()

        if (
            email.isEmpty() ||
            email.length > 320 ||
            email.any(Char::isWhitespace) ||
            email.contains(',')
        ) {
            return false
        }

        val atIndex = email.indexOf('@')

        if (
            atIndex <= 0 ||
            atIndex != email.lastIndexOf('@')
        ) {
            return false
        }

        val localPart =
            email.substring(0, atIndex)
        val domain =
            email.substring(atIndex + 1)
                .lowercase()

        if (
            localPart.isEmpty() ||
            domain.isEmpty() ||
            domain.startsWith('.') ||
            domain.endsWith('.') ||
            !domain.contains('.')
        ) {
            return false
        }

        return domain
            .split('.')
            .all { label ->
                label.isNotEmpty() &&
                    !label.startsWith('-') &&
                    !label.endsWith('-') &&
                    label.all { character ->
                        character in 'A'..'Z' ||
                            character in 'a'..'z' ||
                            character in '0'..'9' ||
                            character == '-'
                    }
            }
    }

    fun suggestCommonEmailAddress(
        value: String,
    ): String? {
        val email = value.trim()

        if (!isPlausibleEmailAddress(email)) {
            return null
        }

        val atIndex = email.lastIndexOf('@')
        val localPart = email.substring(0, atIndex)
        val domain =
            email.substring(atIndex + 1)
                .lowercase()

        if (domain in commonEmailDomains) {
            return null
        }

        var closestDomain: String? = null
        var closestDistance = Int.MAX_VALUE

        commonEmailDomains.forEach { candidate ->
            if (candidate.first() != domain.first()) {
                return@forEach
            }

            val distance =
                editDistance(
                    left = domain,
                    right = candidate,
                )

            if (distance < closestDistance) {
                closestDistance = distance
                closestDomain = candidate
            }
        }

        val suggestion =
            closestDomain ?: return null

        if (closestDistance > 2) {
            return null
        }

        return "$localPart@$suggestion"
    }

    fun passwordRequirementStates(
        password: String,
    ): List<PasswordRequirementState> =
        listOf(
            PasswordRequirementState(
                id = "length",
                label = "At least 12 characters",
                met = password.length >= 12,
            ),
            PasswordRequirementState(
                id = "uppercase",
                label = "At least one uppercase letter",
                met = password.any { it in 'A'..'Z' },
            ),
            PasswordRequirementState(
                id = "lowercase",
                label = "At least one lowercase letter",
                met = password.any { it in 'a'..'z' },
            ),
            PasswordRequirementState(
                id = "number",
                label = "At least one number",
                met = password.any { it in '0'..'9' },
            ),
            PasswordRequirementState(
                id = "symbol",
                label = "At least one symbol",
                met =
                    password.any {
                        it !in 'A'..'Z' &&
                            it !in 'a'..'z' &&
                            it !in '0'..'9'
                    },
            ),
        )

    fun passwordMeetsRequirements(
        password: String,
    ): Boolean =
        passwordRequirementStates(password)
            .all(PasswordRequirementState::met)

    private fun editDistance(
        left: String,
        right: String,
    ): Int {
        var previous =
            IntArray(right.length + 1) {
                it
            }

        for (
            leftIndex in
                1..left.length
        ) {
            val current =
                IntArray(right.length + 1)

            current[0] = leftIndex

            for (
                rightIndex in
                    1..right.length
            ) {
                val substitutionCost =
                    if (
                        left[leftIndex - 1] ==
                            right[rightIndex - 1]
                    ) {
                        0
                    } else {
                        1
                    }

                current[rightIndex] =
                    minOf(
                        current[rightIndex - 1] + 1,
                        previous[rightIndex] + 1,
                        previous[rightIndex - 1] +
                            substitutionCost,
                    )
            }

            previous = current
        }

        return previous[right.length]
    }
}
