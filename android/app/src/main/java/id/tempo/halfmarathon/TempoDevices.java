package id.tempo.halfmarathon;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.*;
import android.content.Intent;
import android.os.Build;
import android.util.Base64;
import android.os.SystemClock;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import com.google.android.gms.wearable.*;
import java.util.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="TempoDevices",permissions={@Permission(alias="ble",strings={Manifest.permission.BLUETOOTH_CONNECT})})
public class TempoDevices extends Plugin implements MessageClient.OnMessageReceivedListener {
    private BluetoothGatt gatt;
    private long lastControl;
    private static volatile long seen;
    private static volatile int bpm;
    static int pulse(){return SystemClock.elapsedRealtime()-seen<12000?bpm:0;}
    private static UUID uuid(int code){return UUID.fromString(String.format(Locale.US,"0000%04x-0000-1000-8000-00805f9b34fb",code));}
    @Override public void load(){ Wearable.getMessageClient(getContext()).addListener(this); }
    @Override protected void handleOnDestroy(){
        Wearable.getMessageClient(getContext()).removeListener(this);
        disconnect();
        super.handleOnDestroy();
    }
    @Override public void onMessageReceived(MessageEvent event){
        if(!event.getPath().startsWith("/tempo/"))return;
        String cmd=event.getPath().substring(7);
        if(!getContext().getSharedPreferences("watch",0).getBoolean("enabled",false))return;
        try{
            JSObject state=RunService.watchStatus(getContext());
            if(Arrays.asList("start","pause","resume","finish").contains(cmd) && SystemClock.elapsedRealtime()-lastControl>1200){
                lastControl=SystemClock.elapsedRealtime();
                notifyListeners("watchAction",new JSObject().put("action",cmd));
            }
            Wearable.getMessageClient(getContext()).sendMessage(event.getSourceNodeId(),"/tempo/state",state.toString().getBytes(StandardCharsets.UTF_8));
        }catch(Exception ignored){}
    }
    @PluginMethod public void watch(PluginCall call){
        var prefs=getContext().getSharedPreferences("watch",0);
        if(call.hasOption("enabled"))prefs.edit().putBoolean("enabled",Boolean.TRUE.equals(call.getBoolean("enabled"))).apply();
        call.resolve(new JSObject().put("enabled",prefs.getBoolean("enabled",false)));
    }
    @SuppressLint("MissingPermission")
    private void disconnect(){
        if(gatt!=null){try{gatt.close();}catch(SecurityException ignored){}gatt=null;}
        bpm=0;
    }
    @SuppressLint("MissingPermission")
    @PluginMethod public void bluetooth(PluginCall call){
        if(call.getBoolean("close",false)){disconnect();call.resolve();return;}
        if(Build.VERSION.SDK_INT>=31 && getPermissionState("ble")!=PermissionState.GRANTED){
            requestPermissionForAlias("ble",call,"granted");return;
        }
        granted(call);
    }
    @SuppressLint("MissingPermission")
    @PermissionCallback private void granted(PluginCall call){
        try{
            if(Build.VERSION.SDK_INT>=31 && getPermissionState("ble")!=PermissionState.GRANTED){call.reject("Izin perangkat sekitar diperlukan.");return;}
            BluetoothAdapter adapter=getContext().getSystemService(BluetoothManager.class).getAdapter();
            if(adapter==null||!adapter.isEnabled()){call.reject("Aktifkan Bluetooth.");return;}
            JSArray devices=new JSArray();
            for(BluetoothDevice device:adapter.getBondedDevices()){
                devices.put(new JSObject().put("address",device.getAddress()).put("name",device.getName()==null?"Sensor":device.getName()));
                if(device.getAddress().equals(call.getString("address"))){
                    disconnect();
                    gatt=device.connectGatt(getContext(),false,callback,BluetoothDevice.TRANSPORT_LE);
                }
            }
            call.resolve(new JSObject().put("devices",devices));
        }catch(Exception ex){call.reject("Periksa Bluetooth dan izin perangkat sekitar.");}
    }
    @SuppressLint("MissingPermission")
    private final BluetoothGattCallback callback=new BluetoothGattCallback(){
        @Override public void onConnectionStateChange(BluetoothGatt g,int status,int state){
            if(g!=gatt)return;
            if(state==BluetoothProfile.STATE_CONNECTED)g.discoverServices();
            else if(state==BluetoothProfile.STATE_DISCONNECTED)disconnect();
        }
        @Override public void onServicesDiscovered(BluetoothGatt g,int status){
            if(g!=gatt)return;
            BluetoothGattService service=g.getService(uuid(0x180d));
            BluetoothGattCharacteristic ch=service==null?null:service.getCharacteristic(uuid(0x2a37));
            BluetoothGattDescriptor descriptor=ch==null?null:ch.getDescriptor(uuid(0x2902));
            if(descriptor==null||!g.setCharacteristicNotification(ch,true)){disconnect();return;}
            descriptor.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            g.writeDescriptor(descriptor);
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic ch){
            if(g!=gatt||!ch.getUuid().equals(uuid(0x2a37)))return;
            int value=PulseCodec.read(ch.getValue());
            if(value>0){
                bpm=value;seen=SystemClock.elapsedRealtime();
                notifyListeners("heart",new JSObject().put("bpm",value));
            }
        }
    };
    @PluginMethod public void share(PluginCall call){
        try{
            byte[] bytes=Base64.decode(call.getString("png",""),Base64.DEFAULT);
            if(bytes.length<8||bytes.length>5000000||bytes[0]!=(byte)137)throw new IOException();
            File file=new File(getContext().getCacheDir(),"Tempo-"+System.currentTimeMillis()+".png");
            try(FileOutputStream stream=new FileOutputStream(file)){stream.write(bytes);}
            Intent send=new Intent(Intent.ACTION_SEND).setType("image/png")
                    .putExtra(Intent.EXTRA_STREAM,FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",file))
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send,"Bagikan kartu Tempo"));
            call.resolve();
        }catch(Exception ex){call.reject("Kartu belum dapat dibagikan.");}
    }
}
