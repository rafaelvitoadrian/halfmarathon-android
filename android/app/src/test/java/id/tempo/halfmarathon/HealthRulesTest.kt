package id.tempo.halfmarathon

import androidx.health.connect.client.records.ExerciseSessionRecord as Session
import java.time.Instant
import java.time.ZoneOffset
import org.junit.Assert.*
import org.junit.Test

class HealthRulesTest {
    private val start = Instant.parse("2026-12-31T17:01:00Z")
    private val end = start.plusSeconds(2700)
    @Test fun runningAndTreadmillOnly() {
        assertEquals(2700L, HealthRules.duration(Session.EXERCISE_TYPE_RUNNING,start,end,end))
        assertEquals(2700L, HealthRules.duration(Session.EXERCISE_TYPE_RUNNING_TREADMILL,start,end,end))
        assertNull(HealthRules.duration(Session.EXERCISE_TYPE_WALKING,start,end,end))
    }
    @Test fun rejectUnfinishedOrEmptySession() {
        assertNull(HealthRules.duration(Session.EXERCISE_TYPE_RUNNING,start,end,start))
        assertNull(HealthRules.duration(Session.EXERCISE_TYPE_RUNNING,start,start,end))
    }
    @Test fun jakartaDateAfterMidnight() {
        assertEquals("2027-01-01T00:01",HealthRules.localStart(start,ZoneOffset.ofHours(7)).toString())
    }
}
