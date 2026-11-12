package in.velstudents.veltechams;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
public final class CampusMessagingService extends FirebaseMessagingService {
 @Override public void onMessageReceived(RemoteMessage message){PushSupport.receive(this,message.getData());}
 @Override public void onNewToken(String token){PushSupport.registerRotatedToken(this,token);}
}
