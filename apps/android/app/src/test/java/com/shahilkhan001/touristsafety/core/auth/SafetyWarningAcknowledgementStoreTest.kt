package com.shahilkhan001.touristsafety.core.auth

import java.nio.file.Files
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SafetyWarningAcknowledgementStoreTest {
    @Test
    fun acknowledgementPersistsForSameAccountAndCanBeCleared() =
        runBlocking {
            val directory =
                Files.createTempDirectory(
                    "safety-warning-store"
                ).toFile()

            try {
                val store =
                    FileSafetyWarningAcknowledgementStore(
                        directory
                    )

                assertFalse(
                    store.isAcknowledged(
                        "tourist-a"
                    )
                )

                store.acknowledge(
                    "tourist-a"
                )

                val restoredStore =
                    FileSafetyWarningAcknowledgementStore(
                        directory
                    )

                assertTrue(
                    restoredStore.isAcknowledged(
                        "tourist-a"
                    )
                )

                assertFalse(
                    restoredStore.isAcknowledged(
                        "tourist-b"
                    )
                )

                restoredStore.clear()

                assertFalse(
                    restoredStore.isAcknowledged(
                        "tourist-a"
                    )
                )
            } finally {
                directory.deleteRecursively()
            }
        }
}
