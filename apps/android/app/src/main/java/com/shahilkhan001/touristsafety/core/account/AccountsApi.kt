package com.shahilkhan001.touristsafety.core.account

import com.shahilkhan001.touristsafety.core.network.ApiClient
import com.shahilkhan001.touristsafety.core.network.ApiRequestException
import io.ktor.http.HttpMethod

class AccountsApi(
    private val apiClient: ApiClient,
) {
    suspend fun resolveSignedInAccount(
        accessToken: String,
    ): AccountView {
        return try {
            apiClient.requestJson(
                path = "/api/v1/auth/bootstrap",
                method = HttpMethod.Post,
                accessToken = accessToken,
            )
        } catch (exception: ApiRequestException) {
            if (exception.statusCode != 403) {
                throw exception
            }

            apiClient.requestJson(
                path = "/api/v1/me",
                accessToken = accessToken,
            )
        }
    }

    suspend fun updateProfile(
        accessToken: String,
        request: UpdateTouristProfileRequest,
    ): TouristProfileView =
        apiClient.requestJson(
            path = "/api/v1/me/profile",
            method = HttpMethod.Patch,
            accessToken = accessToken,
            body = request,
        )

    suspend fun listEmergencyContacts(
        accessToken: String,
    ): List<EmergencyContactView> =
        apiClient.requestJson(
            path = "/api/v1/me/emergency-contacts",
            accessToken = accessToken,
        )

    suspend fun createEmergencyContact(
        accessToken: String,
        request: CreateEmergencyContactRequest,
    ): EmergencyContactView =
        apiClient.requestJson(
            path = "/api/v1/me/emergency-contacts",
            method = HttpMethod.Post,
            accessToken = accessToken,
            body = request,
        )

    suspend fun reorderEmergencyContacts(
        accessToken: String,
        request: ReorderEmergencyContactsRequest,
    ): List<EmergencyContactView> =
        apiClient.requestJson(
            path = "/api/v1/me/emergency-contacts/order",
            method = HttpMethod.Put,
            accessToken = accessToken,
            body = request,
        )

    suspend fun updateEmergencyContact(
        accessToken: String,
        contactId: String,
        request: UpdateEmergencyContactRequest,
    ): EmergencyContactView =
        apiClient.requestJson(
            path = "/api/v1/me/emergency-contacts/$contactId",
            method = HttpMethod.Patch,
            accessToken = accessToken,
            body = request,
        )

    suspend fun deleteEmergencyContact(
        accessToken: String,
        contactId: String,
    ) {
        apiClient.requestNoContent(
            path = "/api/v1/me/emergency-contacts/$contactId",
            method = HttpMethod.Delete,
            accessToken = accessToken,
        )
    }
}
