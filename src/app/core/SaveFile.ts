/** Lo que ofrece la app Android (DownloadsPlugin); en un navegador no existe. */
interface NativeApp {
  isNativePlatform?: () => boolean;
  Plugins?: { Downloads?: { save(file: { name: string; type: string; data: string }): Promise<void> } };
}

function base64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

/** Guarda el archivo y dice dónde quedó. */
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
