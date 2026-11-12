package in.velstudents.veltechams;
public final class CampusApplication extends android.app.Application {
 @Override public void onCreate(){super.onCreate();PushSupport.initializeFromCache(this);}
}
