package com.app.mercado;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /**
     * Arranca la app y, si se abrió desde un enlace, lo atiende.
     * @param savedInstanceState estado guardado, o null si es un arranque nuevo.
     */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(DownloadsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (savedInstanceState == null) {
            openLink(getIntent());
        }
    }

    /**
     * Atiende un enlace cuando la app ya estaba abierta.
     * @param intent lo que pidió abrir Android.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openLink(intent);
    }

    /**
     * Abre en la app el enlace del correo, solo si es el inicio de sesión de nuestra web.
     * @param intent trae el enlace, si lo hay.
     */
    private void openLink(Intent intent) {
        Uri link = intent.getData();
        Uri web = Uri.parse(bridge.getServerUrl());
        if (link == null
                || !"https".equals(link.getScheme())
                || !web.getHost().equals(link.getHost())
                || !"/login".equals(link.getPath())) {
            return;
        }
        // Con una dirección nueva la página se vuelve a cargar aunque ya estuviera en /login.
        Uri fresh = link.buildUpon().appendQueryParameter("correo", String.valueOf(System.currentTimeMillis())).build();
        bridge.getWebView().loadUrl(fresh.toString());
    }
}
