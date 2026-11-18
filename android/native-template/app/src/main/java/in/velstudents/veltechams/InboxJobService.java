package in.velstudents.veltechams;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Periodic cached-inbox reads. Does not refresh AMS, retain a password, or copy session cookies. */
public final class InboxJobService extends JobService {
    static final String CHANNEL = "campus-foreground";
    private static final int JOB = 23601;
    static final Object LOCK = new Object();
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile boolean stopped;
    static SharedPreferences state(Context context) { return context.getSharedPreferences("campus-background-alerts", MODE_PRIVATE); }
    static String tone(Context context) {
        String selected="chime";
        try { selected=new JSONObject(state(context).getString("preferences","{}")).optString("sound","chime"); } catch(Exception ignored) {}
        return java.util.Arrays.asList("chime","bell","soft","drop","bloom","pulse","bright","gentle").contains(selected)?selected:"chime";
    }
    static String channelId(Context context) { return CHANNEL+"-"+tone(context); }
    static Uri soundUri(Context context) {
        int resource=context.getResources().getIdentifier("campus_"+tone(context),"raw",context.getPackageName());
        return resource==0?android.provider.Settings.System.DEFAULT_NOTIFICATION_URI:Uri.parse("android.resource://"+context.getPackageName()+"/"+resource);
    }
    static void channel(Context context) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel=new NotificationChannel(channelId(context),"Campus alerts · "+tone(context),NotificationManager.IMPORTANCE_DEFAULT);
            channel.setSound(soundUri(context),new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ((NotificationManager)context.getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(channel);
        }
    }
    static JSONObject configure(Context context, JSONObject payload) throws Exception {
        synchronized (LOCK) {
            SharedPreferences prefs = state(context);
            boolean enabled = payload.optBoolean("enabled",false) && NotificationManagerCompat.from(context).areNotificationsEnabled();
            String owner = enabled ? NativeBridge.string(payload,"account",100) : "";
            if (!owner.isEmpty() && !owner.matches("[A-Za-z0-9_-]{1,100}")) throw new IllegalArgumentException("Invalid alert account.");
            boolean changed = !owner.equals(prefs.getString("owner",""));
            Set<String> seen = changed ? new HashSet<>() : new HashSet<>(prefs.getStringSet("seen",new HashSet<>()));
            JSONArray baseline = payload.optJSONArray("seen");
            if (baseline != null) for (int i=0;i<Math.min(2000,baseline.length());i++) {
                String id=baseline.optString(i,""); if(id.matches("(academic|social):[A-Za-z0-9_-]{1,100}"))seen.add(id);
            }
            if (seen.size()>2000) seen=new HashSet<>(new java.util.ArrayList<>(seen).subList(seen.size()-2000,seen.size()));
            String revision=changed || !enabled ? java.util.UUID.randomUUID().toString() : prefs.getString("revision",java.util.UUID.randomUUID().toString());
            prefs.edit().putBoolean("enabled",enabled).putString("owner",owner).putString("revision",revision).putStringSet("seen",seen)
                .putString("preferences",payload.optJSONObject("preferences")==null?"{}":payload.getJSONObject("preferences").toString()).apply();
            JobScheduler scheduler=(JobScheduler)context.getSystemService(JOB_SCHEDULER_SERVICE);
            if(!enabled)PushSupport.disable(context);
            if (changed || !enabled) { scheduler.cancel(JOB); NotificationManagerCompat.from(context).cancelAll(); }
            if (enabled && scheduler.getPendingJob(JOB)==null) {
                channel(context);
                JobInfo job=new JobInfo.Builder(JOB,new ComponentName(context,InboxJobService.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15*60*1000L).setPersisted(true).build();
                if(scheduler.schedule(job)!=JobScheduler.RESULT_SUCCESS)throw new IllegalStateException("Android could not schedule background inbox checks.");
            }
            return new JSONObject().put("enabled",enabled).put("minimumMinutes",15);
        }
    }
    @Override public boolean onStartJob(JobParameters params) {
        stopped=false;
        executor.execute(()->{boolean retry=false;try{poll();}catch(Exception error){retry=true;}finally{if(!stopped)jobFinished(params,retry);}});
        return true;
    }
    @Override public boolean onStopJob(JobParameters params) { stopped=true; return true; }
    @Override public void onDestroy(){stopped=true;executor.shutdownNow();super.onDestroy();}
    private boolean current(String owner,String revision) {
        SharedPreferences prefs=state(this);
        return !stopped && prefs.getBoolean("enabled",false) && owner.equals(prefs.getString("owner","")) && revision.equals(prefs.getString("revision",""));
    }
    private void poll() throws Exception {
        SharedPreferences prefs=state(this); String owner=prefs.getString("owner",""),revision=prefs.getString("revision","");
        if(!current(owner,revision) || !NotificationManagerCompat.from(this).areNotificationsEnabled())return;
        CompletableFuture<String> cookies=new CompletableFuture<>();
        new Handler(Looper.getMainLooper()).post(()->{try{cookies.complete(CookieManager.getInstance().getCookie(BuildConfig.DEPLOYMENT_ORIGIN+"/api/campus/session"));}catch(Exception e){cookies.completeExceptionally(e);}});
        String cookie=cookies.get(10,TimeUnit.SECONDS);
        if(cookie==null || cookie.isEmpty())return;
        JSONObject session=new JSONObject(read("/session",cookie));
        JSONObject user=session.getJSONObject("user");
        if(!owner.equals(user.optString("id",user.optString("_id",""))))return;
        for(String source:new String[]{"social","academic"}) {
            if(!current(owner,revision))return;
            JSONArray rows;
            try{rows=new JSONArray(read(source.equals("social")?"/notifications/inbox":"/academics/notifications",cookie));}
            catch(Exception unavailable){continue;} // Each inbox keeps its own last successful IDs.
            for(int i=0;i<Math.min(rows.length(),500);i++) {
                JSONObject row=rows.optJSONObject(i);if(row==null)continue;
                String id=row.optString("id",row.optString("_id",""));if(!id.matches("[A-Za-z0-9_-]{1,100}"))continue;
                String key=source+":"+id;
                synchronized(LOCK) {
                    if(!current(owner,revision))return;
                    Set<String> seen=new HashSet<>(prefs.getStringSet("seen",new HashSet<>()));
                    if(seen.contains(key))continue;
                    if(!row.optBoolean("read",row.optBoolean("isRead",false)))show(key,new JSONObject(prefs.getString("preferences","{}")));
                    seen.add(key);if(seen.size()>2000)seen=new HashSet<>(new java.util.ArrayList<>(seen).subList(seen.size()-2000,seen.size()));
                    prefs.edit().putStringSet("seen",seen).apply();
                }
            }
        }
    }
    private String read(String path,String cookie) throws Exception {
        HttpURLConnection connection=(HttpURLConnection)new URL(BuildConfig.DEPLOYMENT_ORIGIN+"/api/campus"+path).openConnection();
        connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(10000);connection.setReadTimeout(15000);
        connection.setRequestProperty("Cookie",cookie);connection.setRequestProperty("Accept","application/json");
        try {
            if(connection.getResponseCode()!=200 || !String.valueOf(connection.getContentType()).contains("application/json"))throw new java.io.IOException("Inbox unavailable");
            try(InputStream input=connection.getInputStream();ByteArrayOutputStream output=new ByteArrayOutputStream()) {
                byte[] buffer=new byte[8192];int size,total=0;while((size=input.read(buffer))!=-1){total+=size;if(total>1024*1024)throw new java.io.IOException("Inbox response too large");output.write(buffer,0,size);}
                return output.toString(StandardCharsets.UTF_8.name());
            }
        } finally { connection.disconnect(); }
    }
    private void show(String tag,JSONObject preferences) {showAlert(this,tag,preferences);}
    static void showAlert(Context context,String tag,JSONObject preferences) {
        boolean silent=preferences.optBoolean("silent",false) || !preferences.optBoolean("soundEnabled",false);
        if(preferences.optBoolean("quietHoursEnabled",false)) {
            try {
                SimpleDateFormat format=new SimpleDateFormat("HH:mm",Locale.US); format.setTimeZone(TimeZone.getTimeZone(preferences.optString("timeZone","Asia/Kolkata")));
                String now=format.format(new Date()),start=preferences.optString("quietHoursStart","22:00"),end=preferences.optString("quietHoursEnd","07:00");
                silent |= start.equals(end) || (start.compareTo(end)<0?now.compareTo(start)>=0&&now.compareTo(end)<0:now.compareTo(start)>=0||now.compareTo(end)<0);
            }catch(Exception invalid){silent=true;}
        }
        channel(context);
        Intent intent=new Intent(context,MainActivity.class).setData(Uri.parse(BuildConfig.DEPLOYMENT_ORIGIN+"/#/notifications")).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent destination=PendingIntent.getActivity(context,tag.hashCode(),intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        NotificationManagerCompat.from(context).notify(tag,1,new NotificationCompat.Builder(context,channelId(context)).setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("New campus notification").setContentText("Open your campus inbox to read the update.")
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(destination).setSound(soundUri(context)).setSilent(silent).build());
    }
}
