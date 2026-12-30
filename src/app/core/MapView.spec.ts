import { TestBed } from '@angular/core/testing';
import { MapView } from './MapView';

describe('MapView', () => {
  it('draws the markers and reports the clicked point only when it can be picked', async () => {
    const fixture = TestBed.createComponent(MapView);
    fixture.componentRef.setInput('label', 'Mapa');
    fixture.componentRef.setInput('markers', [
      { kind: 'destination', label: 'Entrega', latitude: 19.4, longitude: -99.1 },
    ]);
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    const page: HTMLElement = fixture.nativeElement;
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(page.querySelector('[title="Entrega"]')).not.toBeNull();
    }, 4000); // el mapa se carga aparte y con la máquina ocupada tarda más de un segundo
    const canvas = page.querySelector<HTMLElement>('[role="region"]')!;
    canvas.click();
    expect(picked).not.toHaveBeenCalled();
    fixture.componentRef.setInput('pickable', true);
    canvas.click();
    expect(picked).toHaveBeenCalledWith({ latitude: expect.any(Number), longitude: expect.any(Number) });
  });
});
