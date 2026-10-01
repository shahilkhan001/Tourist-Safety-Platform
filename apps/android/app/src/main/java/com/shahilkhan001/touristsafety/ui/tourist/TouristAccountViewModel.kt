package com.shahilkhan001.touristsafety.ui.tourist

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.shahilkhan001.touristsafety.core.account.*
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

enum class TouristAccountMessageKind {
    SUCCESS,
    ERROR,
}

data class TouristAccountUiState(
    val accountId: String? = null,
    val email: String? = null,
    val savedFullName: String = "",
    val fullName: String = "",
    val isEditingProfile: Boolean = false,
    val isSavingProfile: Boolean = false,
    val message: String? = null,
    val messageKind: TouristAccountMessageKind = TouristAccountMessageKind.SUCCESS,
    
    // Emergency Contacts State
    val contacts: List<EmergencyContactView> = emptyList(),
    val isLoadingContacts: Boolean = false,
    val isSavingContact: Boolean = false,
)

class TouristAccountViewModel(
    private val repository: TouristAccountRepository?,
) : ViewModel() {
    private val _uiState = MutableStateFlow(TouristAccountUiState())
    val uiState: StateFlow<TouristAccountUiState> = _uiState.asStateFlow()

    private var profileSaveJob: Job? = null
    private var contactsJob: Job? = null

    fun bindAuthenticatedAccount(account: AccountView) {
        val current = _uiState.value
        if (current.accountId == account.user.id) return

        profileSaveJob?.cancel()
        contactsJob?.cancel()

        val fullName = account.profile?.fullName?.trim().orEmpty()

        _uiState.value = TouristAccountUiState(
            accountId = account.user.id,
            email = account.user.email?.trim()?.takeIf { it.isNotEmpty() },
            savedFullName = fullName,
            fullName = fullName,
        )
        
        loadEmergencyContacts()
    }

    fun clearAuthenticatedAccount() {
        profileSaveJob?.cancel()
        profileSaveJob = null
        contactsJob?.cancel()
        contactsJob = null

        _uiState.value = TouristAccountUiState()
    }

    // --- Profile Management ---

    fun startProfileEditing() {
        val current = _uiState.value
        if (current.accountId == null || current.isSavingProfile) return
        _uiState.value = current.copy(
            fullName = current.savedFullName,
            isEditingProfile = true,
            message = null,
        )
    }

    fun changeProfileName(value: String) {
        val current = _uiState.value
        if (!current.isEditingProfile || current.isSavingProfile) return
        _uiState.value = current.copy(fullName = value, message = null)
    }

    fun cancelProfileEditing() {
        val current = _uiState.value
        if (current.isSavingProfile) return
        _uiState.value = current.copy(
            fullName = current.savedFullName,
            isEditingProfile = false,
            message = null,
        )
    }

    fun saveProfile() {
        val current = _uiState.value
        val accountId = current.accountId ?: return
        if (!current.isEditingProfile || current.isSavingProfile) return

        val validationMessage = TouristAccountValidation.profileValidationMessage(current.fullName)
        if (validationMessage != null) {
            _uiState.value = current.copy(
                message = validationMessage,
                messageKind = TouristAccountMessageKind.ERROR,
            )
            return
        }

        val normalizedName = TouristAccountValidation.normalizedProfileName(current.fullName)
        val accountRepository = repository ?: run {
            showError("Unable to update your profile right now. Please try again.")
            return
        }

        _uiState.value = current.copy(isSavingProfile = true, message = null)

        profileSaveJob = viewModelScope.launch {
            try {
                val updated = accountRepository.updateProfile(normalizedName)
                if (_uiState.value.accountId != accountId) return@launch

                val persistedName = updated.fullName?.trim().orEmpty()
                _uiState.value = _uiState.value.copy(
                    savedFullName = persistedName,
                    fullName = persistedName,
                    isEditingProfile = false,
                    isSavingProfile = false,
                    message = "Profile updated successfully.",
                    messageKind = TouristAccountMessageKind.SUCCESS,
                )
            } catch (_: Exception) {
                if (_uiState.value.accountId == accountId) {
                    _uiState.value = _uiState.value.copy(
                        isSavingProfile = false,
                        message = "Unable to update your profile right now. Please try again.",
                        messageKind = TouristAccountMessageKind.ERROR,
                    )
                }
            } finally {
                profileSaveJob = null
            }
        }
    }

    // --- Emergency Contacts Management ---

    fun loadEmergencyContacts() {
        val accountRepository = repository ?: return
        contactsJob?.cancel()
        
        _uiState.value = _uiState.value.copy(isLoadingContacts = true, message = null)
        
        contactsJob = viewModelScope.launch {
            try {
                val contacts = accountRepository.listEmergencyContacts()
                _uiState.value = _uiState.value.copy(
                    contacts = contacts,
                    isLoadingContacts = false
                )
            } catch (_: Exception) {
                _uiState.value = _uiState.value.copy(
                    isLoadingContacts = false,
                    message = "Unable to load emergency contacts.",
                    messageKind = TouristAccountMessageKind.ERROR
                )
            }
        }
    }

    fun deleteEmergencyContact(contactId: String) {
        val accountRepository = repository ?: return
        val current = _uiState.value
        if (current.isSavingContact) return
        
        _uiState.value = current.copy(isSavingContact = true, message = null)
        
        viewModelScope.launch {
            try {
                accountRepository.deleteEmergencyContact(contactId)
                val updatedContacts = accountRepository.listEmergencyContacts()
                _uiState.value = _uiState.value.copy(
                    contacts = updatedContacts,
                    isSavingContact = false,
                    message = "Contact deleted.",
                    messageKind = TouristAccountMessageKind.SUCCESS
                )
            } catch (_: Exception) {
                _uiState.value = _uiState.value.copy(
                    isSavingContact = false,
                    message = "Unable to delete contact.",
                    messageKind = TouristAccountMessageKind.ERROR
                )
            }
        }
    }

    fun saveEmergencyContact(contactId: String?, input: EmergencyContactInput) {
        val accountRepository = repository ?: return
        val current = _uiState.value
        if (current.isSavingContact) return

        val normalized = TouristAccountValidation.normalizeEmergencyContact(input)
        if (normalized == null) {
            val error = TouristAccountValidation.emergencyContactValidationMessage(input)
                ?: "Invalid contact details."
            showError(error)
            return
        }

        _uiState.value = current.copy(isSavingContact = true, message = null)

        viewModelScope.launch {
            try {
                if (contactId == null) {
                    accountRepository.createEmergencyContact(
                        CreateEmergencyContactRequest(
                            name = normalized.name,
                            relationship = normalized.relationship,
                            phoneNumber = normalized.phoneNumber,
                            email = normalized.email
                        )
                    )
                } else {
                    accountRepository.updateEmergencyContact(
                        contactId,
                        UpdateEmergencyContactRequest(
                            name = normalized.name,
                            relationship = normalized.relationship,
                            phoneNumber = normalized.phoneNumber,
                            email = normalized.email
                        )
                    )
                }
                val updatedContacts = accountRepository.listEmergencyContacts()
                _uiState.value = _uiState.value.copy(
                    contacts = updatedContacts,
                    isSavingContact = false,
                    message = if (contactId == null) "Contact added successfully." else "Contact updated successfully.",
                    messageKind = TouristAccountMessageKind.SUCCESS
                )
            } catch (_: Exception) {
                _uiState.value = _uiState.value.copy(
                    isSavingContact = false,
                    message = "Unable to save contact right now.",
                    messageKind = TouristAccountMessageKind.ERROR
                )
            }
        }
    }
    
    private fun showError(msg: String) {
        _uiState.value = _uiState.value.copy(
            message = msg,
            messageKind = TouristAccountMessageKind.ERROR
        )
    }
}

class TouristAccountViewModelFactory(
    private val repository: TouristAccountRepository?,
) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        require(modelClass.isAssignableFrom(TouristAccountViewModel::class.java))
        return TouristAccountViewModel(repository = repository) as T
    }
}
