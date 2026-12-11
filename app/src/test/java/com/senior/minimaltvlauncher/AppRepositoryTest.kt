package com.senior.minimaltvlauncher

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AppRepositoryTest {
    @Test fun acceptsPublicHttpsUrls() {
        assertTrue(isAllowedHttpsUrl("https://example.com/live.m3u8"))
        assertTrue(isAllowedHttpsUrl("HTTPS://example.com/stream"))
    }

    @Test fun rejectsInsecureOrUnsupportedUrls() {
        listOf("http://example.com/live", "file:///etc/passwd", "content://media/item", "https:///missing-host", "https://user@example.com/live", "not a URL").forEach {
            assertFalse("Should reject $it", isAllowedHttpsUrl(it))
        }
    }
}