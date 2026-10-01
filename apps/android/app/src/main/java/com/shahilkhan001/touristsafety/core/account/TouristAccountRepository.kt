package com.shahilkhan001.touristsafety.core.account

import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.auth

class TouristAccountSessionUnavailableException :
    Exception("Authenticated Tourist session is unavailable.")

class TouristAccountRepository(
    private val supabaseClient: SupabaseClient,
    private val accountsApi: AccountsApi,
) {
    suspend fun updateProfile(
        fullName: String?,
    ): TouristProfileView =
        accountsApi.updateProfile(
            accessToken = requireAccessToken(),
            request =
                UpdateTouristProfileRequest(
                    fullName = fullName,
                ),
        )

    suspend fun listEmergencyContacts():
        List<EmergencyContactView> =
        accountsApi.listEmergencyContacts(
            requireAccessToken()
        )

    suspend fun createEmergencyContact(
        request: CreateEmergencyContactRequest,
    ): EmergencyContactView =
        accountsApi.createEmergencyContact(
            accessToken = requireAccessToken(),
            request = request,
        )

    suspend fun reorderEmergencyContacts(
        contactIds: List<String>,
    ): List<EmergencyContactView> =
        accountsApi.reorderEmergencyContacts(
            accessToken = requireAccessToken(),
            request =
                ReorderEmergencyContactsRequest(
                    contactIds = contactIds
                ),
        )

    suspend fun updateEmergencyContact(
        contactId: String,
        request: UpdateEmergencyContactRequest,
    ): EmergencyContactView =
        accountsApi.updateEmergencyContact(
            accessToken = requireAccessToken(),
            contactId = contactId,
            request = request,
        )

    suspend fun deleteEmergencyContact(
        contactId: String,
    ) {
        accountsApi.deleteEmergencyContact(
            accessToken = requireAccessToken(),
            contactId = contactId,
        )
    }

    private suspend fun requireAccessToken(): String {
        supabaseClient.auth.awaitInitialization()

        return supabaseClient.auth
            .currentAccessTokenOrNull()
            ?: throw
                TouristAccountSessionUnavailableException()
    }
}
