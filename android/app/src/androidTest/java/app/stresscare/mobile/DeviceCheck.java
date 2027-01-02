package app.stresscare.mobile;

import android.app.*;
import android.content.Intent;
import android.os.*;
import java.util.concurrent.*;

// Only compiled into the test APK. Leave a real reset alarm behind when the test process exits.
public final class DeviceCheck extends Instrumentation {
    private MainActivity activity;
    @Override public void onCreate(Bundle args) { super.onCreate(args); start(); }
    private String evaluate(String js) throws Exception {
        CompletableFuture<String> answer = new CompletableFuture<>();
        runOnMainSync(() -> activity.web.evaluateJavascript(js, answer::complete));
        return answer.get(10,TimeUnit.SECONDS);
    }
    private void waitFor(String js) throws Exception {
        for(int i=0;i<90;i++) {
            if("true".equals(evaluate("Boolean("+js+")")))return;
            Thread.sleep(200);
        }
        throw new AssertionError(js+" not ready. UI: "+evaluate("document.body.innerText.slice(0,450)"));
    }
    @Override public void onStart() {
        Bundle out = new Bundle();
        try {
            activity=(MainActivity)startActivitySync(new Intent(getTargetContext(),MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            waitFor("document.querySelector('dialog[open]')");
            evaluate("document.querySelector('dialog .primary').click()");
            waitFor("!document.querySelector('dialog[open]')");
            if (!Alarms.exact(activity)) throw new AssertionError("No alarm access");
            evaluate("location.hash='reset'");
            waitFor("document.querySelector('.page8 .slide')");
            evaluate("document.querySelector('.page8 .slide').click()");
            waitFor("JSON.parse(StressCareAndroid.read(3))?.total===60");
            evaluate("document.querySelector('.page8 .slide').click()");
            waitFor("StressCareAndroid.read(3)==='null'");
            evaluate("document.querySelector('.page8 .slide').click()");
            waitFor("JSON.parse(StressCareAndroid.read(3))?.end>Date.now()");
            evaluate("document.querySelector('[aria-label=\"Reset timer\"]').click()");
            waitFor("StressCareAndroid.read(3)==='null'");
            evaluate("document.querySelector('.page8 .slide').click()");
            waitFor("JSON.parse(StressCareAndroid.read(3))?.end>Date.now()+55000");
            out.putString("result","RESET_ARMED");
            finish(Activity.RESULT_OK,out);
        } catch(Throwable t) {
            out.putString("reason",t.toString());
            finish(Activity.RESULT_CANCELED,out);
        }
    }
}
