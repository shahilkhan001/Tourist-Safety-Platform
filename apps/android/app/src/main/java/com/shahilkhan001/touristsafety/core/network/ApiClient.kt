package com.shahilkhan001.touristsafety.core.network

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.cio.CIO
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.accept
import io.ktor.client.request.bearerAuth
import io.ktor.http.contentType
import io.ktor.client.request.request
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpMethod
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

class ApiRequestException(
    val statusCode: Int,
    override val message: String,
) : Exception(message)

class ApiClient(
    apiBaseUrl: String,
) : AutoCloseable {
    @PublishedApi
    internal val baseUrl = apiBaseUrl.trimEnd('/')

    @PublishedApi
    internal val httpClient = HttpClient(CIO) {
        expectSuccess = false
        install(ContentNegotiation) {
            json(JSON)
        }
    }

    @PublishedApi
    internal fun requireValidPath(path: String) {
        require(path.startsWith('/')) {
            """API path must begin with "/"."""
        }
    }

    @PublishedApi
    internal suspend fun responseException(
        response: HttpResponse,
    ): ApiRequestException {
        val message = runCatching {
            val body = response.bodyAsText()
            JSON.parseToJsonElement(body)
                .jsonObject["message"]
                ?.jsonPrimitive
                ?.contentOrNull
                ?.trim()
                ?.takeIf { it.isNotEmpty() }
        }.getOrNull() ?: "The API request failed."

        return ApiRequestException(
            statusCode = response.status.value,
            message = message,
        )
    }

    internal suspend inline fun <reified T> requestJson(
        path: String,
        method: HttpMethod = HttpMethod.Get,
        accessToken: String? = null,
    ): T {
        requireValidPath(path)

        val response = httpClient.request("$baseUrl$path") {
            this.method = method
            accept(ContentType.Application.Json)

            if (!accessToken.isNullOrBlank()) {
                bearerAuth(accessToken)
            }
        }

        if (response.status.value !in 200..299) {
            throw responseException(response)
        }

        return response.body()
    }

    internal suspend inline fun <
        reified T,
        reified B,
    > requestJson(
        path: String,
        method: HttpMethod,
        accessToken: String? = null,
        body: B,
    ): T {
        requireValidPath(path)

        val response = httpClient.request("$baseUrl$path") {
            this.method = method
            accept(ContentType.Application.Json)
            contentType(ContentType.Application.Json)
            setBody(body)

            if (!accessToken.isNullOrBlank()) {
                bearerAuth(accessToken)
            }
        }

        if (response.status.value !in 200..299) {
            throw responseException(response)
        }

        return response.body()
    }

    internal suspend fun requestNoContent(
        path: String,
        method: HttpMethod,
        accessToken: String? = null,
    ) {
        requireValidPath(path)

        val response = httpClient.request("$baseUrl$path") {
            this.method = method

            if (!accessToken.isNullOrBlank()) {
                bearerAuth(accessToken)
            }
        }

        if (response.status.value !in 200..299) {
            throw responseException(response)
        }
    }

    override fun close() {
        httpClient.close()
    }

    private companion object {
        val JSON = Json {
            ignoreUnknownKeys = true
        }
    }
}
