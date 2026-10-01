package com.shahilkhan001.touristsafety.core.auth

import java.io.File
import java.security.MessageDigest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

interface SafetyWarningAcknowledgementStore {
    suspend fun isAcknowledged(
        accountId: String,
    ): Boolean

    suspend fun acknowledge(
        accountId: String,
    )

    suspend fun clear()
}

class FileSafetyWarningAcknowledgementStore(
    directory: File,
) : SafetyWarningAcknowledgementStore {
    private val markerFile =
        File(
            directory,
            MARKER_FILE_NAME,
        )

    override suspend fun isAcknowledged(
        accountId: String,
    ): Boolean =
        withContext(Dispatchers.IO) {
            val expected =
                fingerprint(accountId)

            runCatching {
                markerFile
                    .takeIf(File::isFile)
                    ?.readText()
                    ?.trim()
                    ?.equals(
                        expected,
                        ignoreCase = false,
                    ) == true
            }.getOrDefault(false)
        }

    override suspend fun acknowledge(
        accountId: String,
    ) {
        withContext(Dispatchers.IO) {
            markerFile.writeText(
                fingerprint(accountId)
            )
        }
    }

    override suspend fun clear() {
        withContext(Dispatchers.IO) {
            markerFile.delete()
        }
    }

    private fun fingerprint(
        accountId: String,
    ): String =
        MessageDigest
            .getInstance("SHA-256")
            .digest(
                accountId.encodeToByteArray()
            )
            .joinToString("") { byte ->
                "%02x".format(
                    byte.toInt() and 0xff
                )
            }

    private companion object {
        const val MARKER_FILE_NAME =
            "safety_warning_ack_v1"
    }
}
