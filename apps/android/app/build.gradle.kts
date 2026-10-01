import java.net.URI
import java.util.Properties

fun String.asBuildConfigString(): String =
    "\"${replace("\\", "\\\\").replace("\"", "\\\"")}\""

val androidConfig = Properties().apply {
    val configFile = rootProject.file("android-config.properties")
    if (configFile.isFile) {
        configFile.inputStream().use(::load)
    }
}

fun configValue(name: String): String? =
    androidConfig.getProperty(name)?.trim()?.takeIf { it.isNotEmpty() }

fun normalizeHttpUrl(value: String, name: String): String {
    val uri = try {
        URI(value)
    } catch (_: Exception) {
        throw GradleException("$name must be a valid absolute URL.")
    }

    if (!uri.isAbsolute || (uri.scheme != "http" && uri.scheme != "https")) {
        throw GradleException("$name must use http or https.")
    }

    return value.trimEnd('/')
}

val apiBaseUrl =
    normalizeHttpUrl(configValue("API_BASE_URL") ?: "http://localhost:3001", "API_BASE_URL")
val webBaseUrl =
    normalizeHttpUrl(configValue("WEB_BASE_URL") ?: "http://localhost:3000", "WEB_BASE_URL")
val supabaseUrlValue = configValue("SUPABASE_URL")
val supabasePublishableKey = configValue("SUPABASE_PUBLISHABLE_KEY")

if ((supabaseUrlValue == null) != (supabasePublishableKey == null)) {
    throw GradleException(
        "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together."
    )
}

val supabaseUrl =
    supabaseUrlValue?.let { normalizeHttpUrl(it, "SUPABASE_URL") } ?: ""

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "com.shahilkhan001.touristsafety"
    compileSdk {
        version = release(36)
    }

    defaultConfig {
        applicationId = "com.shahilkhan001.touristsafety"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"

        buildConfigField("String", "API_BASE_URL", apiBaseUrl.asBuildConfigString())
        buildConfigField("String", "WEB_BASE_URL", webBaseUrl.asBuildConfigString())
        buildConfigField("String", "SUPABASE_URL", supabaseUrl.asBuildConfigString())
        buildConfigField(
            "String",
            "SUPABASE_PUBLISHABLE_KEY",
            (supabasePublishableKey ?: "").asBuildConfigString(),
        )

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            optimization {
                enable = false
            }
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.supabase.auth)
    implementation(libs.ktor.client.cio)
    implementation(libs.ktor.client.content.negotiation)
    implementation(libs.ktor.serialization.kotlinx.json)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.google.libphonenumber)
    testImplementation(libs.junit)
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.junit)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
}