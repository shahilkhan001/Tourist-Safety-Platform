package com.shahilkhan001.touristsafety

import android.app.Application
import com.shahilkhan001.touristsafety.core.AppContainer

class TouristSafetyApplication : Application() {
    val container: AppContainer by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
        AppContainer(this)
    }
}
