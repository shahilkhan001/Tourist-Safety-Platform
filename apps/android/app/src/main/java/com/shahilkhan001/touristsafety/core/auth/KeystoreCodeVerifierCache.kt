package com.shahilkhan001.touristsafety.core.auth

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import io.github.jan.supabase.auth.CodeVerifierCache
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

class KeystoreCodeVerifierCache(
    context: Context,
) : CodeVerifierCache {
    private val verifierFile =
        AtomicFile(
            File(
                context.applicationContext.noBackupFilesDir,
                VERIFIER_FILE_NAME,
            )
        )
    private val mutex = Mutex()

    override suspend fun saveCodeVerifier(
        codeVerifier: String,
    ) {
        require(
            codeVerifier.length in 43..128
        ) {
            "Invalid PKCE code verifier length."
        }

        mutex.withLock {
            withContext(Dispatchers.IO) {
                val cipher =
                    Cipher.getInstance(TRANSFORMATION)
                cipher.init(
                    Cipher.ENCRYPT_MODE,
                    getOrCreateSecretKey(),
                )

                val ciphertext =
                    cipher.doFinal(
                        codeVerifier.encodeToByteArray()
                    )
                val output = verifierFile.startWrite()

                try {
                    val data = DataOutputStream(output)
                    data.writeInt(cipher.iv.size)
                    data.write(cipher.iv)
                    data.writeInt(ciphertext.size)
                    data.write(ciphertext)
                    data.flush()

                    verifierFile.finishWrite(output)
                } catch (exception: Exception) {
                    verifierFile.failWrite(output)
                    throw exception
                }
            }
        }
    }

    override suspend fun loadCodeVerifier(): String? =
        mutex.withLock {
            withContext(Dispatchers.IO) {
                if (!verifierFile.baseFile.isFile) {
                    null
                } else {
                    try {
                        val encrypted =
                            DataInputStream(
                                verifierFile.openRead()
                            ).use { data ->
                                val ivLength = data.readInt()
                                require(
                                    ivLength in
                                        MIN_GCM_IV_LENGTH..
                                        MAX_GCM_IV_LENGTH
                                ) {
                                    "Invalid stored PKCE IV length."
                                }
                                val iv =
                                    ByteArray(ivLength)
                                        .also(data::readFully)

                                val ciphertextLength =
                                    data.readInt()
                                require(
                                    ciphertextLength in
                                        1..MAX_CIPHERTEXT_LENGTH
                                ) {
                                    "Invalid stored PKCE ciphertext length."
                                }
                                val ciphertext =
                                    ByteArray(ciphertextLength)
                                        .also(data::readFully)

                                EncryptedVerifier(
                                    iv = iv,
                                    ciphertext = ciphertext,
                                )
                            }

                        val key = getExistingSecretKey()

                        if (key == null) {
                            clearUnreadableVerifier()
                        } else {
                            val cipher =
                                Cipher.getInstance(
                                    TRANSFORMATION
                                )
                            cipher.init(
                                Cipher.DECRYPT_MODE,
                                key,
                                GCMParameterSpec(
                                    GCM_TAG_LENGTH_BITS,
                                    encrypted.iv,
                                ),
                            )

                            val verifier =
                                cipher.doFinal(
                                    encrypted.ciphertext
                                ).decodeToString()

                            if (
                                verifier.length !in 43..128
                            ) {
                                clearUnreadableVerifier()
                            } else {
                                verifier
                            }
                        }
                    } catch (
                        exception: CancellationException
                    ) {
                        throw exception
                    } catch (_: Exception) {
                        clearUnreadableVerifier()
                    }
                }
            }
        }

    override suspend fun deleteCodeVerifier() {
        mutex.withLock {
            withContext(Dispatchers.IO) {
                verifierFile.delete()
            }
        }
    }

    private fun getOrCreateSecretKey(): SecretKey {
        getExistingSecretKey()?.let { return it }

        return KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE,
        )
            .apply {
                init(
                    KeyGenParameterSpec.Builder(
                        KEY_ALIAS,
                        KeyProperties.PURPOSE_ENCRYPT or
                            KeyProperties.PURPOSE_DECRYPT,
                    )
                        .setBlockModes(
                            KeyProperties.BLOCK_MODE_GCM
                        )
                        .setEncryptionPaddings(
                            KeyProperties.ENCRYPTION_PADDING_NONE
                        )
                        .build()
                )
            }
            .generateKey()
    }

    private fun getExistingSecretKey(): SecretKey? {
        val keyStore =
            KeyStore.getInstance(
                ANDROID_KEYSTORE
            ).apply {
                load(null)
            }

        return keyStore.getKey(
            KEY_ALIAS,
            null,
        ) as? SecretKey
    }

    private fun clearUnreadableVerifier(): String? {
        verifierFile.delete()
        return null
    }

    private data class EncryptedVerifier(
        val iv: ByteArray,
        val ciphertext: ByteArray,
    )

    private companion object {
        const val ANDROID_KEYSTORE = "AndroidKeyStore"
        const val KEY_ALIAS =
            "tourist_safety_supabase_pkce_v1"
        const val VERIFIER_FILE_NAME =
            "supabase_pkce_verifier_v1.enc"
        const val TRANSFORMATION =
            "AES/GCM/NoPadding"
        const val GCM_TAG_LENGTH_BITS = 128
        const val MIN_GCM_IV_LENGTH = 12
        const val MAX_GCM_IV_LENGTH = 32
        const val MAX_CIPHERTEXT_LENGTH = 1024
    }
}
