package id.tempo.halfmarathon;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.location.LocationManager;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;

@CapacitorPlugin(name="RunGPS", permissions = {
    @Permission(alias="location", strings={Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}),
    @Permission(alias="notification", strings={Manifest.permission.POST_NOTIFICATIONS})
})
public class RunGPS extends Plugin {
    @PluginMethod public void control(PluginCall call) {
        Context context = getContext();
        String action = call.getString("action", "status");
        if (action.equals("start") || action.equals("resume")) {
            if (getPermissionState("location") != PermissionState.GRANTED) {
                requestPermissionForAlias("location", call, "granted");
                return;
            }
            notifyIfAllowed(call);
            return;
        }
        try {
            call.resolve(RunService.command(context,action,call.getString("id",""),call.getInt("offset",0)));
        } catch (Exception error) {
            call.reject("Rekaman GPS tidak dapat dibaca.");
        }
    }

    @PermissionCallback private void granted(PluginCall call) {
        if (getPermissionState("location") == PermissionState.GRANTED) notifyIfAllowed(call);
        else call.reject("Aktifkan izin lokasi akurat untuk Tempo di Pengaturan Android.");
    }

    private void notifyIfAllowed(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notification") == PermissionState.PROMPT) {
            requestPermissionForAlias("notification",call,"startRecording");
        } else startRecording(call);
    }

    @PermissionCallback private void startRecording(PluginCall call) {
        Context context = getContext();
        try {
            if (!context.getSystemService(LocationManager.class).isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                call.reject("Aktifkan GPS di Pengaturan Android.");
                return;
            }
            context.startForegroundService(new Intent(context,RunService.class).setAction(call.getString("action")));
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("Buka Tempo di layar dan periksa izin lokasi.");
        }
    }
}
