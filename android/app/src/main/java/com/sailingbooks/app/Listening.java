package com.sailingbooks.app;

import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.OutputStream;
import java.io.IOException;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;

@CapacitorPlugin(name="Listening")
public class Listening extends Plugin {
    private OutputStream backup;
    @PluginMethod public void createBackup(PluginCall call){
        Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/zip").putExtra(Intent.EXTRA_TITLE,"Sailing-Books.zip");
        startActivityForResult(call,picker,"backupSelected");
    }
    @ActivityCallback private void backupSelected(PluginCall call, ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()!=android.app.Activity.RESULT_OK || result.getData()==null){
            call.reject("Backup cancelled");return;
        }
        try{
            closeBackup();
            backup=getContext().getContentResolver().openOutputStream(result.getData().getData(),"wt");
            if(backup==null)throw new IOException();
            call.resolve();
        } catch(Exception e){call.reject("Cannot open backup file",e);}
    }
    private void closeBackup() throws IOException {
        OutputStream stream=backup;
        backup=null;
        if(stream!=null)stream.close();
    }
    @PluginMethod public void writeBackup(PluginCall call){
        try{
            if(backup==null)throw new IOException();
            if(call.getBoolean("done",false))closeBackup();
            else backup.write(android.util.Base64.decode(call.getString("data",""),android.util.Base64.DEFAULT));
            call.resolve();
        }catch(Exception e){
            try{closeBackup();}catch(IOException ignored){}
            call.reject("Could not write backup",e);
        }
    }
    static WeakReference<Listening> client = new WeakReference<>(null);
    @Override public void load(){ client = new WeakReference<>(this); }
    static void control(String action,long time){
        Listening plugin=client.get();
        if(plugin!=null){
            JSObject event=new JSObject();
            event.put("action",action);
            event.put("time",time);
            plugin.notifyListeners("control",event);
        }
    }
    @PluginMethod public void update(PluginCall call){
        Intent intent=new Intent(getContext(),ListeningService.class);
        boolean playing=call.getBoolean("playing",false);
        intent.putExtra("playing",playing);
        intent.putExtra("title",call.getString("title","Audiobook"));
        intent.putExtra("time",call.getData().optLong("time",0L));
        intent.putExtra("duration",call.getData().optLong("duration",0L));
        intent.putExtra("speed",(float)call.getData().optDouble("speed",1d));
        try {
            if(playing) androidx.core.content.ContextCompat.startForegroundService(getContext(),intent);
            else if(ListeningService.active) getContext().startService(intent);
            call.resolve();
        } catch(Exception e){call.reject("Playback controls unavailable",e);}
    }
    @PluginMethod public void close(PluginCall call){
        getContext().stopService(new Intent(getContext(),ListeningService.class));call.resolve();
    }
    @Override protected void handleOnDestroy(){
        try{closeBackup();}catch(IOException ignored){}
        if(client.get()==this)getContext().stopService(new Intent(getContext(),ListeningService.class));
    }
}
