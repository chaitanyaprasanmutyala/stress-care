package app.stresscare.mobile;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    static final String HOME = "https://appassets.androidplatform.net/";
    WebView web;
    private AlertDialog alarmDialog;
    private byte[] pdf;
    private final BroadcastReceiver updates = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent intent) { showRinging(); }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(218,229,213));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        root.addView(web);
        setContentView(root);
        web.setBackgroundColor(Color.rgb(218,229,213));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return !req.getUrl().toString().startsWith(HOME);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri uri = req.getUrl();
                String path = uri.getPath();
                if (uri.toString().startsWith(HOME) && path != null && !path.contains("..")) {
                    String file = path.equals("/") ? "index.html" : path.substring(1);
                    String type = switch (file.substring(file.lastIndexOf('.')+1)) {
                        case "js" -> "text/javascript";
                        case "css" -> "text/css";
                        case "svg" -> "image/svg+xml";
                        case "webp" -> "image/webp";
                        case "woff2" -> "font/woff2";
                        case "webmanifest" -> "application/manifest+json";
                        default -> "text/html";
                    };
                    try {
                        return new WebResourceResponse(type, type.startsWith("text/")?"UTF-8":null,
                            200,"OK",java.util.Collections.singletonMap("Cache-Control","no-store"),
                            getAssets().open(file));
                    } catch (IOException ignore) { }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,null);
            }
        });
        web.addJavascriptInterface(new Bridge(),"StressCareAndroid");
        web.loadUrl(HOME);
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
    }
    private void navigateBack() {
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.dispatchEvent(new Event('cancel',{cancelable:true}));return true;})()",
            handled -> {
                if ("true".equals(handled)) return;
                if (web.canGoBack()) web.goBack(); else moveTaskToBack(true);
            });
    }
    @Override public void onBackPressed() { navigateBack(); }
    @Override protected void onStart() {
        super.onStart();
        IntentFilter filter = new IntentFilter(RingService.UPDATE);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(updates,filter,Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(updates,filter);
    }
    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        Alarms.restore(this);
        changed();
        showRinging();
    }
    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }
    @Override protected void onStop() {
        unregisterReceiver(updates);
        super.onStop();
    }
    @Override protected void onDestroy() {
        if (alarmDialog!=null) alarmDialog.dismiss();
        web.removeJavascriptInterface("StressCareAndroid");
        web.destroy();
        super.onDestroy();
    }
    private void showRinging() {
        if (!RingService.ringing) {
            if (alarmDialog!=null) alarmDialog.dismiss();
            return;
        }
        if (alarmDialog!=null && alarmDialog.isShowing()) return;
        alarmDialog = new AlertDialog.Builder(this)
            .setIcon(R.drawable.lotus).setTitle("Time’s up")
            .setMessage("Your STRESSCARE timer has finished.")
            .setCancelable(false).setPositiveButton("Stop", (d,w) ->
                stopService(new Intent(this,RingService.class))).show();
    }
    private void changed() {
        web.evaluateJavascript("window.dispatchEvent(new Event('alarmaccess'))",null);
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] result) {
        super.onRequestPermissionsResult(code,names,result);
        changed();
    }
    private void settings(Intent intent) {
        try { startActivity(intent); }
        catch (ActivityNotFoundException e) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:"+getPackageName())));
        }
    }

    final class Bridge {
        @JavascriptInterface public boolean exact() { return Alarms.exact(MainActivity.this); }
        @JavascriptInterface public boolean alerts() {
            return getSystemService(NotificationManager.class).areNotificationsEnabled();
        }
        @JavascriptInterface public int volume() {
            return getSystemService(android.media.AudioManager.class).getStreamVolume(android.media.AudioManager.STREAM_ALARM);
        }
        @JavascriptInterface public void allowAlarms() {
            if (Build.VERSION.SDK_INT >= 31)
                runOnUiThread(() -> settings(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:"+getPackageName()))));
        }
        @JavascriptInterface public void allowNotifications() {
            runOnUiThread(() -> {
                SharedPreferences p = getPreferences(MODE_PRIVATE);
                if (Build.VERSION.SDK_INT >= 33 && !p.getBoolean("asked",false)) {
                    p.edit().putBoolean("asked",true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},1);
                } else settings(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
            });
        }
        @JavascriptInterface public boolean arm(int id, long end, int seconds, String tone) {
            return Alarms.start(MainActivity.this,id,end,seconds,tone);
        }
        @JavascriptInterface public void cancel(int id) { Alarms.cancel(MainActivity.this,id); }
        @JavascriptInterface public String read(int id) { return Alarms.read(MainActivity.this,id); }
        @JavascriptInterface public void clear() {
            for(int i=0;i<Alarms.COUNT;i++) Alarms.cancel(MainActivity.this,i);
            stopService(new Intent(MainActivity.this,RingService.class));
            getSystemService(NotificationManager.class).cancelAll();
        }
        @JavascriptInterface public void printKit() {
            runOnUiThread(() -> getSystemService(PrintManager.class).print("STRESSCARE",
                web.createPrintDocumentAdapter("Calm Kit"),null));
        }
        @JavascriptInterface public void saveBackup(String data) {
            if (data==null || data.length()>6000000) return;
            runOnUiThread(() -> {
                pdf = data.getBytes(StandardCharsets.UTF_8);
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE,"STRESSCARE-backup.json");
                startActivityForResult(save, 2);
            });
        }
        @JavascriptInterface public void importBackup() {
            runOnUiThread(() -> startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"),3));
        }
        @JavascriptInterface public void saveKit(String encoded) {
            if (encoded==null || encoded.length()>16000000 || !encoded.startsWith("JVBERi0")) return;
            runOnUiThread(() -> {
                pdf = Base64.decode(encoded, Base64.DEFAULT);
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE,"My Personal Calm Kit.pdf");
                startActivityForResult(save, 2);
            });
        }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code,result,data);
        if (code==3 && result==RESULT_OK && data!=null && data.getData()!=null) {
            new Thread(() -> {
                try (InputStream in = getContentResolver().openInputStream(data.getData())) {
                    if (in==null) throw new IOException();
                    ByteArrayOutputStream output = new ByteArrayOutputStream();
                    byte[] buffer=new byte[8192];
                    for (int n;(n=in.read(buffer))!=-1;) {
                        if (output.size()+n>8000000) throw new IOException();
                        output.write(buffer,0,n);
                    }
                    String file = org.json.JSONObject.quote(output.toString("UTF-8"));
                    runOnUiThread(() -> web.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('stresscare-restore',{detail:"+file+"}))",null));
                } catch (IOException | SecurityException problem) {
                    runOnUiThread(() -> Toast.makeText(this,"Could not open this backup",Toast.LENGTH_LONG).show());
                }
            }).start();
            return;
        }
        if (code!=2) return;
        byte[] content = pdf;
        pdf = null;
        if (result!=RESULT_OK || content==null || data==null || data.getData()==null) return;
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                if (out==null) throw new IOException();
                out.write(content);
            } catch (IOException | SecurityException problem) {
                runOnUiThread(() -> Toast.makeText(this,"Could not save this file",Toast.LENGTH_LONG).show());
            }
        }).start();
    }
}
