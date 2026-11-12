package in.velstudents.veltechams;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import androidx.core.app.NotificationManagerCompat;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.android.gms.tasks.Tasks;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

final class PushSupport {
 private static SharedPreferences config(Context c){return c.getSharedPreferences("campus-push-config",Context.MODE_PRIVATE);}
 static void initializeFromCache(Context c){try{String raw=config(c).getString("publicConfig","");if(!raw.isEmpty())initialize(c,new JSONObject(raw));}catch(Exception ignored){}}
 private static synchronized void initialize(Context c,JSONObject value)throws Exception{
  if(!value.optBoolean("configured",false))return;
  if(FirebaseApp.getApps(c).isEmpty())FirebaseApp.initializeApp(c,new FirebaseOptions.Builder().setApiKey(value.getString("apiKey")).setApplicationId(value.getString("applicationId")).setProjectId(value.getString("projectId")).setGcmSenderId(value.getString("senderId")).build());
  FirebaseMessaging.getInstance().setAutoInitEnabled(InboxJobService.state(c).getBoolean("enabled",false));
 }
 static JSONObject token(Context c)throws Exception{
  JSONObject value=new JSONObject(request("/push/config",null,null,null));
  if(!value.optBoolean("configured",false))return new JSONObject().put("configured",false);
  config(c).edit().putString("publicConfig",value.toString()).apply();initialize(c,value);
  if(!InboxJobService.state(c).getBoolean("enabled",false))return new JSONObject().put("configured",true).put("enabled",false);
  FirebaseMessaging.getInstance().setAutoInitEnabled(true);
  String id=config(c).getString("installationId","");if(id.isEmpty()){id=java.util.UUID.randomUUID().toString();config(c).edit().putString("installationId",id).apply();}
  String token=Tasks.await(FirebaseMessaging.getInstance().getToken(),12,TimeUnit.SECONDS);
  return new JSONObject().put("configured",true).put("installationId",id).put("token",token);
 }
 static void disable(Context c){try{if(!FirebaseApp.getApps(c).isEmpty())FirebaseMessaging.getInstance().setAutoInitEnabled(false);}catch(Exception ignored){}}
 private static String cookie()throws Exception{
  CompletableFuture<String> value=new CompletableFuture<>();new Handler(Looper.getMainLooper()).post(()->{try{value.complete(CookieManager.getInstance().getCookie(BuildConfig.DEPLOYMENT_ORIGIN+"/api/campus/session"));}catch(Exception e){value.completeExceptionally(e);}});return value.get(5,TimeUnit.SECONDS);
 }
 private static boolean current(Context c,String owner,String revision){SharedPreferences p=InboxJobService.state(c);return p.getBoolean("enabled",false)&&owner.equals(p.getString("owner",""))&&revision.equals(p.getString("revision",""));}
 static void registerRotatedToken(Context c,String token){
  try{SharedPreferences p=InboxJobService.state(c);String owner=p.getString("owner",""),revision=p.getString("revision","");if(!current(c,owner,revision))return;String cookie=cookie();if(cookie==null)return;JSONObject session=new JSONObject(request("/session",cookie,null,null));if(!owner.equals(session.getJSONObject("user").optString("id")) || !current(c,owner,revision))return;String id=config(c).getString("installationId","");if(id.isEmpty())return;request("/push/devices",cookie,new JSONObject().put("installationId",id).put("token",token),session.getString("csrfToken"));}catch(Exception ignored){}
 }
 static void receive(Context c,java.util.Map<String,String> data){
  try{if(!"campus-inbox".equals(data.get("kind")) || !NotificationManagerCompat.from(c).areNotificationsEnabled())return;
   SharedPreferences p=InboxJobService.state(c);String owner=p.getString("owner",""),revision=p.getString("revision",""),id=data.get("notificationId");
   if(id==null || !id.matches("[a-fA-F0-9]{24}") || !owner.equals(data.get("account")) || !config(c).getString("installationId","").equals(data.get("installationId")) || !current(c,owner,revision))return;
   String cookie=cookie();if(cookie==null)return;JSONObject session=new JSONObject(request("/session",cookie,null,null));if(!owner.equals(session.getJSONObject("user").optString("id")) || !current(c,owner,revision))return;
   JSONArray inbox=new JSONArray(request("academic".equals(data.get("source"))?"/academics/notifications":"/notifications/inbox",cookie,null,null));boolean unread=false;
   for(int i=0;i<inbox.length();i++){JSONObject row=inbox.optJSONObject(i);if(row!=null && id.equals(row.optString("id",row.optString("_id"))) && !row.optBoolean("read",row.optBoolean("isRead",false))){unread=true;break;}}
   if(!unread)return;String key=("academic".equals(data.get("source"))?"academic:":"social:")+id;
   synchronized(InboxJobService.LOCK){if(!current(c,owner,revision))return;Set<String> seen=new HashSet<>(p.getStringSet("seen",new HashSet<>()));if(seen.contains(key))return;InboxJobService.showAlert(c,key,new JSONObject(p.getString("preferences","{}")));seen.add(key);p.edit().putStringSet("seen",seen).apply();}
  }catch(Exception ignored){/* The periodic owned-inbox job remains the retry path. */}
 }
 private static String request(String path,String cookie,JSONObject body,String csrf)throws Exception{
  HttpURLConnection connection=(HttpURLConnection)new URL(BuildConfig.DEPLOYMENT_ORIGIN+"/api/campus"+path).openConnection();connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(3000);connection.setReadTimeout(5000);connection.setRequestProperty("Accept","application/json");if(cookie!=null)connection.setRequestProperty("Cookie",cookie);
  if(body!=null){connection.setRequestMethod("PUT");connection.setDoOutput(true);connection.setRequestProperty("Content-Type","application/json");connection.setRequestProperty("Origin",BuildConfig.DEPLOYMENT_ORIGIN);connection.setRequestProperty("X-CSRF-Token",csrf);try(java.io.OutputStream out=connection.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}}
  try{if(connection.getResponseCode()!=200 || !String.valueOf(connection.getContentType()).contains("application/json"))throw new java.io.IOException("Phone delivery unavailable");try(InputStream in=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buffer=new byte[8192];int n,total=0;while((n=in.read(buffer))!=-1){total+=n;if(total>1024*1024)throw new java.io.IOException("Inbox too large");out.write(buffer,0,n);}return out.toString(StandardCharsets.UTF_8.name());}}finally{connection.disconnect();}
 }
}
