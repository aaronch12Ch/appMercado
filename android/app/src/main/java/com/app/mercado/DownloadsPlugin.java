package com.app.mercado;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.annotation.RequiresApi;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

/** La vista web de Android no descarga archivos creados en la página; esto los guarda en Descargas. */
@CapacitorPlugin(name = "Downloads")
public class DownloadsPlugin extends Plugin {

    /**
     * Guarda en Descargas el archivo que manda la web.
     * @param call nombre, tipo y contenido en base64; responde bien o con el motivo del rechazo.
     */
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String type = call.getString("type", "");
        String data = call.getString("data", "");
        // Solo los tipos de una carta, y un nombre sin carpetas.
        if (!name.matches("[A-Za-z0-9-]{1,60}\\.(pdf|jpg|png)") || !type.matches("application/pdf|image/(jpeg|png)")) {
            call.reject("Archivo no permitido.");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Este Android es muy antiguo para guardar el archivo.");
            return;
        }
        try {
            write(name, type, Base64.decode(data, Base64.DEFAULT));
            call.resolve();
        } catch (IOException | IllegalArgumentException failure) {
            call.reject("No se pudo guardar el archivo.");
        }
    }

    /**
     * Escribe el archivo en la carpeta Descargas.
     * @param name nombre del archivo.
     * @param type tipo de contenido.
     * @param content bytes a guardar.
     * @throws IOException si no se puede crear o escribir.
     */
    @RequiresApi(Build.VERSION_CODES.Q)
    private void write(String name, String type, byte[] content) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, name);
        values.put(MediaStore.Downloads.MIME_TYPE, type);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri target = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (target == null) {
            throw new IOException("sin destino");
        }
        try (OutputStream output = resolver.openOutputStream(target)) {
            if (output == null) {
                throw new IOException("sin destino");
            }
            output.write(content);
        }
    }
}
