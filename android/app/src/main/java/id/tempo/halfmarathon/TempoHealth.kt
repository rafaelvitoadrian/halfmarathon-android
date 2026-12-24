package id.tempo.halfmarathon

import android.content.Intent
import androidx.core.net.toUri
import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.*
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.*

@CapacitorPlugin(name = "TempoHealth")
class TempoHealth : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val permissions by lazy {
        setOf(HealthPermission.getReadPermission(ExerciseSessionRecord::class),
              HealthPermission.getReadPermission(DistanceRecord::class))
    }
    private fun reply(call: PluginCall, state: String, items: JSArray = JSArray()) {
        call.resolve(JSObject().put("state",state).put("items",items))
    }

    @PluginMethod
    fun read(call: PluginCall) = loadSessions(call, call.getBoolean("request",false) == true)

    @ActivityCallback
    private fun permissionResult(call: PluginCall?, result: ActivityResult) {
        // Check the actual grants again, including partial approvals and cancellation.
        if (call != null) loadSessions(call,false)
    }

    private fun loadSessions(call: PluginCall, request: Boolean) {
        scope.launch {
            try {
                if (Build.VERSION.SDK_INT < 28) return@launch reply(call,"unavailable")
                when (HealthConnectClient.getSdkStatus(context)) {
                    HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> return@launch reply(call,"update")
                    HealthConnectClient.SDK_AVAILABLE -> Unit
                    else -> return@launch reply(call,"unavailable")
                }
                val client = HealthConnectClient.getOrCreate(context)
                if (!client.permissionController.getGrantedPermissions().containsAll(permissions)) {
                    if (!request) return@launch reply(call,"denied")
                    withContext(Dispatchers.Main) {
                        val intent = PermissionController.createRequestPermissionResultContract()
                            .createIntent(activity, permissions)
                        startActivityForResult(call,intent,"permissionResult")
                    }
                    return@launch
                }
                val end = Instant.now()
                val range = TimeRangeFilter.between(end.minus(Duration.ofDays(30)),end)
                val items = JSArray()
                var token: String? = null
                do {
                    val page = client.readRecords(ReadRecordsRequest(
                        recordType=ExerciseSessionRecord::class,timeRangeFilter=range,
                        ascendingOrder=false,pageToken=token,pageSize=100))
                    for (run in page.records) {
                        val seconds = HealthRules.duration(run.exerciseType, run.startTime, run.endTime, end)
                            ?: continue
                        val origin = run.metadata.dataOrigin
                        // Never add distance from a second watch or another recording app.
                        val total = client.aggregate(AggregateRequest(
                            metrics=setOf(DistanceRecord.DISTANCE_TOTAL),
                            timeRangeFilter=TimeRangeFilter.between(run.startTime,run.endTime),
                            dataOriginFilter=setOf(origin)))
                        val local = HealthRules.localStart(run.startTime,run.startZoneOffset ?: ZoneId.systemDefault())
                        items.put(JSObject().put("id",run.metadata.id).put("date",local.toLocalDate().toString())
                            .put("time",local.toLocalTime().toString().take(5)).put("seconds",seconds)
                            .put("source",origin.packageName)
                            .put("meters",total[DistanceRecord.DISTANCE_TOTAL]?.inMeters ?: 0.0))
                        if (items.length() >= 50) break
                    }
                    token = page.pageToken
                } while (token != null && items.length() < 50)
                reply(call,"ready",items)
            } catch (e: CancellationException) { throw e }
            catch (e: SecurityException) { reply(call,"denied") }
            catch (e: Exception) { call.reject("Health Connect belum dapat dibaca.") }
        }
    }

    @PluginMethod
    fun settings(call: PluginCall) {
        activity.runOnUiThread {
            try {
                val intent = if (call.getBoolean("update",false)==true)
                    Intent(Intent.ACTION_VIEW,"https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata".toUri())
                else Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
                activity.startActivity(intent)
                call.resolve()
            } catch (e: Exception) { call.reject("Buka Health Connect melalui Pengaturan Android.") }
        }
    }

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }
}
