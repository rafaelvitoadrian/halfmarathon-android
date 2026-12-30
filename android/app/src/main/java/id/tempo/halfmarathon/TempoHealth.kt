package id.tempo.halfmarathon

import android.content.Intent
import androidx.core.net.toUri
import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Length
import java.time.LocalDate
import java.time.LocalTime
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
                        if (origin.packageName == context.packageName) continue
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
    fun metrics(call: PluginCall) = optional(call,true)

    @ActivityCallback
    private fun grants(call: PluginCall?, result: ActivityResult) {
        if (call != null) optional(call,false)
    }

    private fun optional(call: PluginCall, request: Boolean) {
        scope.launch {
            try {
                if (Build.VERSION.SDK_INT < 28 || HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE)
                    return@launch reply(call,"unavailable")
                val api = HealthConnectClient.getOrCreate(context)
                val action = call.getString("action")
                val write = action == "write"
                val rest = action == "rest"
                val hr = HealthPermission.getReadPermission(HeartRateRecord::class)
                val cadence = HealthPermission.getReadPermission(StepsCadenceRecord::class)
                val elevation = HealthPermission.getReadPermission(ElevationGainedRecord::class)
                val sleep = HealthPermission.getReadPermission(SleepSessionRecord::class)
                val resting = HealthPermission.getReadPermission(RestingHeartRateRecord::class)
                val hrv = HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class)
                val needed = when {
                    write -> setOf(HealthPermission.getWritePermission(ExerciseSessionRecord::class),HealthPermission.getWritePermission(DistanceRecord::class))
                    rest -> setOf(sleep,resting,hrv)
                    else -> setOf(hr,cadence,elevation)
                }
                val allowed = api.permissionController.getGrantedPermissions()
                if (request && !allowed.containsAll(needed)) {
                    withContext(Dispatchers.Main) {
                        val intent = PermissionController.createRequestPermissionResultContract().createIntent(activity,needed)
                        startActivityForResult(call,intent,"grants")
                    }
                    return@launch
                }
                if (allowed.intersect(needed).isEmpty() || (write && !allowed.containsAll(needed))) return@launch reply(call,"denied")
                val out = JSObject().put("state","ready")
                val zone = ZoneId.systemDefault()
                if (rest) {
                    val end = Instant.now()
                    val start = end.minus(Duration.ofDays(14))
                    fun range() = TimeRangeFilter.between(start,end)
                    val nights = if (sleep in allowed) api.readRecords(ReadRecordsRequest(SleepSessionRecord::class,range())).records else emptyList()
                    val pulse = if (resting in allowed) api.readRecords(ReadRecordsRequest(RestingHeartRateRecord::class,range(),ascendingOrder=false)).records else emptyList()
                    val variability = if (hrv in allowed) api.readRecords(ReadRecordsRequest(HeartRateVariabilityRmssdRecord::class,range(),ascendingOrder=false)).records else emptyList()
                    val days = JSArray()
                    for (i in 0L..13L) {
                        val day = LocalDate.now(zone).minusDays(i)
                        val obj = JSObject().put("date",day.toString())
                        nights.filter { it.endTime.atZone(zone).toLocalDate()==day }.maxOfOrNull { Duration.between(it.startTime,it.endTime).toMinutes() }?.let { obj.put("sleep",it) }
                        pulse.firstOrNull { it.time.atZone(zone).toLocalDate()==day }?.let { obj.put("rest",it.beatsPerMinute) }
                        variability.firstOrNull { it.time.atZone(zone).toLocalDate()==day }?.let { obj.put("hrv",it.heartRateVariabilityMillis) }
                        if(obj.length()>1) days.put(obj)
                    }
                    out.put("days",days)
                } else {
                    val date = LocalDate.parse(call.getString("date"))
                    val start = date.atTime(LocalTime.parse(call.getString("time"))).atZone(zone).toInstant()
                    val seconds = call.getInt("seconds")!!.toLong()
                    require(seconds in 1..86400)
                    val end=start.plusSeconds(seconds)
                    val offset=zone.rules.getOffset(start)
                    val stopOffset=zone.rules.getOffset(end)
                    if (write) {
                        require(!end.isAfter(Instant.now()))
                        val key="tempo-"+call.getString("id")
                        fun meta(suffix:String) = Metadata.manualEntry(clientRecordId=key+suffix,clientRecordVersion=System.currentTimeMillis())
                        val session = ExerciseSessionRecord(startTime=start,startZoneOffset=offset,endTime=end,endZoneOffset=stopOffset,
                            exerciseType=ExerciseSessionRecord.EXERCISE_TYPE_RUNNING, metadata=meta("-run"),title="Lari Tempo")
                        val distance=DistanceRecord(start,offset,end,stopOffset,Length.meters(call.getDouble("meters")!!),meta("-distance"))
                        api.insertRecords(listOf(session,distance))
                    } else {
                        val range=TimeRangeFilter.between(start,end)
                        if (hr in allowed) {
                            val points=api.readRecords(ReadRecordsRequest(HeartRateRecord::class,range)).records
                                .flatMap { it.samples }.filter { it.time>=start && it.time<end }
                                .sortedBy { it.time }.distinctBy { Duration.between(start,it.time).seconds/5 }.take(17280)
                            val samples=JSArray()
                            for (p in points) samples.put(JSArray().put(Duration.between(start,p.time).seconds).put(p.beatsPerMinute))
                            if(points.isNotEmpty())out.put("pulse",samples)
                        }
                        if (cadence in allowed) api.aggregate(AggregateRequest(setOf(StepsCadenceRecord.RATE_AVG),range))[StepsCadenceRecord.RATE_AVG]?.let {out.put("cadence",it)}
                        if (elevation in allowed) api.aggregate(AggregateRequest(setOf(ElevationGainedRecord.ELEVATION_GAINED_TOTAL),range))[ElevationGainedRecord.ELEVATION_GAINED_TOTAL]?.let {out.put("climb",it.inMeters)}
                    }
                }
                call.resolve(out)
            } catch (e: CancellationException) {throw e}
            catch (e: SecurityException) {reply(call,"denied")}
            catch (e: Exception) {call.reject("Periksa waktu sesi dan akses Health Connect.")}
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
