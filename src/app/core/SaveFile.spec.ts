import { saveFile } from './SaveFile';

describe('saveFile', () => {
  const file = new Blob(['hola'], { type: 'application/pdf' });
  const inApp = (plugins: object) =>
    ({ defaultView: { Capacitor: { isNativePlatform: () => true, Plugins: plugins } } }) as unknown as Document;

  it('hands the file to the Android app', async () => {
    const save = vi.fn().mockResolvedValue(undefined);

    const message = await saveFile(inApp({ Downloads: { save } }), file, 'carta-1.pdf');

    expect(save).toHaveBeenCalledWith({ name: 'carta-1.pdf', type: 'application/pdf', data: 'aG9sYQ==' });
    expect(message).toContain('Descargas');
  });

  it('asks to update an app that cannot save', async () => {
    await expect(saveFile(inApp({}), file, 'carta-1.pdf')).rejects.toThrow('Actualiza la app');
  });
});
