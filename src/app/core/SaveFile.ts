/** Lo que ofrece la app Android (DownloadsPlugin); en un navegador no existe. */
interface NativeApp {
  isNativePlatform?: () => boolean;
  Plugins?: { Downloads?: { save(file: { name: string; type: string; data: string }): Promise<void> } };
}

/**
 * @param file archivo.
 * @returns su contenido en base64.
 */
function base64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Guarda un archivo: en la app Android va a Descargas; en el navegador se descarga.
 * Guarda el archivo y dice dónde quedó.
 * @param document documento de la página.
 * @param file contenido.
 * @param name nombre con el que se guarda.
 * @returns aviso de dónde quedó (vacío en el navegador).
 */
export async function saveFile(document: Document, file: Blob, name: string): Promise<string> {
  const app = (document.defaultView as (Window & { Capacitor?: NativeApp }) | null)?.Capacitor;
  if (app?.isNativePlatform?.()) {
    const downloads = app.Plugins?.Downloads;
    if (!downloads) {
      throw new Error('Actualiza la app para poder descargar archivos.');
    }
    await downloads.save({ name, type: file.type, data: await base64(file) });
    return `Se guardó en Descargas como ${name}.`;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return '';
}
