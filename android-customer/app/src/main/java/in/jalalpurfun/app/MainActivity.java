package in.jalalpurfun.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;

/**
 * Shows the customer website full-screen. The login page draws its own "Continue with Google" button
 * (and the mobile-number option); when tapped it calls JalalpurAndroid.googleSignIn(), and this activity
 * runs native Google Sign-In, exchanges the ID token with the backend, and installs the session in the page.
 */
public class MainActivity extends Activity {
    private static final int GOOGLE_SIGN_IN = 4107;
    private static final String LOGIN_URL = "https://jalalpur-fuun-frontend.onrender.com/login";
    private static final String APP_HOST = "jalalpur-fuun-frontend.onrender.com";
    private static final String API_URL = "https://jalalpur-fuun-backend.onrender.com";
    private static final String WEB_CLIENT_ID = "676087519308-973qhinqr41dq851utmqgjmalotj4t4t.apps.googleusercontent.com";

    private WebView webView;
    private GoogleSignInClient googleClient;

    /** Called from the login page's JavaScript. Only our own site is ever loaded in this WebView. */
    private class LoginBridge {
        @JavascriptInterface
        public void googleSignIn() {
            runOnUiThread(() -> startActivityForResult(googleClient.getSignInIntent(), GOOGLE_SIGN_IN));
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(124, 45, 18));
        getWindow().setNavigationBarColor(Color.rgb(67, 20, 7));

        webView = new WebView(this);
        setContentView(webView);

        GoogleSignInOptions options = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestEmail()
            .requestIdToken(WEB_CLIENT_ID)
            .build();
        googleClient = GoogleSignIn.getClient(this, options);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        CookieManager.getInstance().setAcceptCookie(true);
        webView.addJavascriptInterface(new LoginBridge(), "JalalpurAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && APP_HOST.equals(uri.getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }
        });

        if (savedInstanceState == null) webView.loadUrl(LOGIN_URL);
        else webView.restoreState(savedInstanceState);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != GOOGLE_SIGN_IN) return;
        try {
            GoogleSignInAccount account = GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException.class);
            exchangeGoogleToken(account.getIdToken());
        } catch (ApiException error) {
            // 12501 = the user closed the Google account picker
            reportError(error.getStatusCode() == 12501 ? "" : "Google sign-in failed (code " + error.getStatusCode() + ")");
        }
    }

    private void exchangeGoogleToken(String idToken) {
        if (idToken == null) {
            reportError("Google sign-in failed. Please try again.");
            return;
        }
        Executors.newSingleThreadExecutor().execute(() -> {
            try {
                HttpURLConnection connection = (HttpURLConnection) new URL(API_URL + "/auth/google").openConnection();
                connection.setRequestMethod("POST");
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(30000);
                connection.setDoOutput(true);
                byte[] body = new JSONObject().put("idToken", idToken).toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream output = connection.getOutputStream()) { output.write(body); }
                int status = connection.getResponseCode();
                BufferedReader reader = new BufferedReader(new InputStreamReader(
                    status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream()));
                StringBuilder responseText = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) responseText.append(line);
                JSONObject response = new JSONObject(responseText.toString());
                if (status < 200 || status >= 300) throw new Exception(response.optString("error", "Sign-in failed"));
                String token = response.getString("token");
                JSONObject user = response.getJSONObject("user");
                runOnUiThread(() -> installSession(token, user));
            } catch (Exception error) {
                runOnUiThread(() -> reportError(error.getMessage()));
            }
        });
    }

    /** Tells the login page sign-in stopped (clears its spinner). An empty message means the user cancelled. */
    private void reportError(String message) {
        if (message != null && !message.isEmpty()) Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        webView.evaluateJavascript(
            "window.onNativeGoogleError&&window.onNativeGoogleError(" + JSONObject.quote(message == null ? "" : message) + ");",
            null);
    }

    private void installSession(String token, JSONObject user) {
        // optString turns JSON null into the text "null", so check for a real phone number explicitly.
        boolean hasPhone = !user.isNull("phone") && !user.optString("phone").isEmpty();
        String script = "localStorage.setItem('userToken'," + JSONObject.quote(token) + ");" +
            "localStorage.setItem('user'," + JSONObject.quote(user.toString()) + ");" +
            "location.replace(" + JSONObject.quote(hasPhone ? "/" : "/login") + ");";
        webView.evaluateJavascript(script, null);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
