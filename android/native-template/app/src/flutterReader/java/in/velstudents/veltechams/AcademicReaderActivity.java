package in.velstudents.veltechams;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.annotation.NonNull;
import io.flutter.embedding.android.FlutterActivity;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.plugin.common.MethodChannel;

public final class AcademicReaderActivity extends FlutterActivity {
    @Override protected void onCreate(Bundle state) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        super.onCreate(state);
    }
    @Override public void configureFlutterEngine(@NonNull FlutterEngine engine) {
        super.configureFlutterEngine(engine);
        new MethodChannel(engine.getDartExecutor().getBinaryMessenger(),
                "in.velstudents.veltechams/academic-reader").setMethodCallHandler((call, result) -> {
            if ("read".equals(call.method)) result.success(AcademicReaderData.take());
            else result.notImplemented();
        });
    }
    @Override protected void onStop() {
        super.onStop();
        AcademicReaderData.take();
        finish();
    }
}
