package id.tempo.halfmarathon

import androidx.health.connect.client.records.ExerciseSessionRecord
import java.time.Duration
import java.time.Instant
import java.time.ZoneId

internal object HealthRules {
    fun duration(type: Int, start: Instant, end: Instant, now: Instant): Long? {
        if (type != ExerciseSessionRecord.EXERCISE_TYPE_RUNNING &&
            type != ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL) return null
        if (end > now) return null
        return Duration.between(start,end).seconds.takeIf { it in 1..86400L }
    }

    fun localStart(start: Instant, zone: ZoneId) = start.atZone(zone).toLocalDateTime()
}
