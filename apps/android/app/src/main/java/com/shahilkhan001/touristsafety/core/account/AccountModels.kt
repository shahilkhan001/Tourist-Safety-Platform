package com.shahilkhan001.touristsafety.core.account

import kotlinx.serialization.Serializable

@Serializable
enum class ApplicationRole {
    TOURIST,
    SOC_OPERATOR,
    SOC_SUPERVISOR,
    RESPONDER,
}

@Serializable
enum class ApplicationStatus {
    ACTIVE,
    DISABLED,
    DELETION_PENDING,
    DELETED,
}

@Serializable
data class AccountView(
    val user: AccountUserView,
    val profile: AccountProfileView?,
)

@Serializable
data class AccountUserView(
    val id: String,
    val email: String?,
    val role: ApplicationRole,
    val status: ApplicationStatus,
)

@Serializable
data class AccountProfileView(
    val fullName: String?,
)

@Serializable
data class TouristProfileView(
    val fullName: String?,
)

@Serializable
data class EmergencyContactView(
    val id: String,
    val name: String,
    val relationship: String?,
    val phoneNumber: String,
    val email: String?,
    val sortOrder: Int,
)

@Serializable
data class UpdateTouristProfileRequest(
    val fullName: String?,
)

@Serializable
data class CreateEmergencyContactRequest(
    val name: String,
    val relationship: String?,
    val phoneNumber: String,
    val email: String?,
)

@Serializable
data class UpdateEmergencyContactRequest(
    val name: String,
    val relationship: String?,
    val phoneNumber: String,
    val email: String?,
)

@Serializable
data class ReorderEmergencyContactsRequest(
    val contactIds: List<String>,
)
