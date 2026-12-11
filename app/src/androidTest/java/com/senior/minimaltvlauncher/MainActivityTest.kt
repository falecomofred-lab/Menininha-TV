package com.senior.minimaltvlauncher

import androidx.test.core.app.ActivityScenario
import org.junit.Assert.assertTrue
import org.junit.Test

class MainActivityTest {
    @Test fun launchesMainScreen() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            scenario.onActivity { activity -> assertTrue(activity.window.decorView.isShown) }
        }
    }
}
