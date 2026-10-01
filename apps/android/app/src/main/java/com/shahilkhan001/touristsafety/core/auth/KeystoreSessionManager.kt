package com.shahilkhan001.touristsafety.core.auth

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import io.github.jan.supabase.auth.SessionManager
import io.github.jan.supabase.auth.user.UserSession
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

class KeystoreSessionManager(
    context: Context,
) : SessionManager {
    private val sessionFile =
        AtomicFile(File(context.applicationContext.noBackupFilesDir, SESSION_FILE_NAME))
    private val mutex = Mutex()
    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    override suspend fun saveSession(session: UserSession) {
        mutex.withLock {
            withContext(Dispatchers.IO) {
                val cipher = Cipher.getInstance(TRANSFORMATION)
                cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())

                val plaintext = json.encodeToString(session).encodeToByteArray()
                val ciphertext = cipher.doFinal(plaintext)
                val output = sessionFile.startWrite()

                try {
                    val data = DataOutputStream(output)
                    data.writeInt(cipher.iv.size)
                    data.write(cipher.iv)
                    data.writeInt(ciphertext.size)
                    data.write(ciphertext)
                    data.flush()

                    sessionFile.finishWrite(output)
                } catch (exception: Exception) {
                    sessionFile.failWrite(output)
                    throw exception
                }
            }
        }
    }

    override suspend fun loadSession(): UserSession? =
        mutex.withLock {
            withContext(Dispatchers.IO) {
                if (!sessionFile.baseFile.isFile) {
                    return@withContext null
                }

                try {
                    val encryptedSession = DataInputStream(sessionFile.openRead()).use { data ->
                        val ivLength = data.readInt()
                        require(ivLength in MIN_GCM_IV_LENGTH..MAX_GCM_IV_LENGTH) {
                            "Invalid stored session IV length."
                        }
                        val iv = ByteArray(ivLength).also(data::readFully)

                        val ciphertextLength = data.readInt()
                        require(ciphertextLength in 1..MAX_CIPHERTEXT_LENGTH) {
                            "Invalid stored session ciphertext length."
                        }
                        val ciphertext = ByteArray(ciphertextLength).also(data::readFully)

                        EncryptedSession(iv = iv, ciphertext = ciphertext)
                    }

                    val cipher = Cipher.getInstance(TRANSFORMATION)
                    cipher.init(
                        Cipher.DECRYPT_MODE,
                        getExistingSecretKey() ?: return@withContext clearUnreadableSession(),
                        GCMParameterSpec(GCM_TAG_LENGTH_BITS, encryptedSession.iv),
                    )

                    val plaintext = cipher.doFinal(encryptedSession.ciphertext)
                    json.decodeFromString<UserSession>(plaintext.decodeToString())
                } catch (exception: CancellationException) {
                    throw exception
                } catch (_: Exception) {
                    clearUnreadableSession()
                }
            }
        }

    override suspend fun deleteSession() {
        mutex.withLock {
            withContext(Dispatchers.IO) {
                sessionFile.delete()
            }
        }
    }

    private fun getOrCreateSecretKey(): SecretKey {
        getExistingSecretKey()?.let { return it }

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
            .apply {
                init(
                    KeyGenParameterSpec.Builder(
                        KEY_ALIAS,
                        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                    )
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .build()
                )
            }
            .generateKey()
    }

    private fun getExistingSecretKey(): SecretKey? {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        return keyStore.getKey(KEY_ALIAS, null) as? SecretKey
    }

    private fun clearUnreadableSession(): UserSession? {
        sessionFile.delete()
        return null
    }

    private data class EncryptedSession(
        val iv: ByteArray,
        val ciphertext: ByteArray,
    )

    private companion object {
        const val ANDROID_KEYSTORE = "AndroidKeyStore"
        const val KEY_ALIAS = "tourist_safety_supabase_session_v1"
        const val SESSION_FILE_NAME = "supabase_session_v1.enc"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val GCM_TAG_LENGTH_BITS = 128
        const val MIN_GCM_IV_LENGTH = 12
        const val MAX_GCM_IV_LENGTH = 32
        const val MAX_CIPHERTEXT_LENGTH = 1024 * 1024
    }
}
