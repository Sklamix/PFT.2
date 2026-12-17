plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// Base URL of the PFT backend. Native builds point at whatever server you pass:
//   ./gradlew assembleDebug -PpftApiBase=http://192.168.0.123:3000
// The default is the production origin, so a plain build behaves like the live app.
val apiBase = (project.findProperty("pftApiBase") ?: "https://professionalfundedtrader.com")
    .toString()
    .trimEnd('/')

android {
    namespace = "com.pft.terminal"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.pft.terminal"
        minSdk = 24
        targetSdk = 36
        versionCode = 17
        versionName = "3.0.0-m4.0"

        buildConfigField("String", "API_BASE", "\"$apiBase\"")
        // The WebView build keeps the session in a httpOnly cookie on the prod
        // origin. The native build owns its own cookie jar, so the same endpoints
        // work unchanged — only the transport is different.
        manifestPlaceholders["pftCleartext"] = if (apiBase.startsWith("http://")) "true" else "false"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    buildTypes {
        debug {
            // Side-by-side with the WebView app (com.pft.terminal), so both can be
            // installed during the migration.
            applicationIdSuffix = ".debug"
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.03.01")
    implementation(composeBom)

    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.navigation:navigation-compose:2.9.5")
    implementation("androidx.datastore:datastore-preferences:1.1.7")

    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    // Liquid Glass: backdrop blur, vibrancy and edge refraction (RuntimeShader).
    implementation("io.github.kyant0:backdrop:1.0.6")
    // Continuous-curvature Capsule shape used by the glass bar (compile-time:
    // Backdrop only brings it in at runtime).
    implementation("io.github.kyant0:shapes:1.2.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
