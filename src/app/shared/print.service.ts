import { ApplicationRef, ComponentRef, EnvironmentInjector, Injectable, Type, createComponent, inject } from '@angular/core';

/**
 * Drukuje wskazany komponent (a nie całą stronę): renderuje go do #print-root poza aplikacją, a style druku
 * (styles.scss) chowają wtedy wszystko poza nim. Użytkownik może wybrać „Zapisz jako PDF” w oknie druku.
 */
@Injectable({ providedIn: 'root' })
export class PrintService {
  private readonly appRef = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);

  print<T>(component: Type<T>, inputs: Record<string, unknown> = {}): void {
    const host = document.createElement('div');
    host.id = 'print-root';
    document.body.appendChild(host);
    document.body.classList.add('printing');
    const ref: ComponentRef<T> = createComponent(component, { environmentInjector: this.injector, hostElement: host });
    for (const [k, v] of Object.entries(inputs)) ref.setInput(k, v);
    this.appRef.attachView(ref.hostView);
    ref.changeDetectorRef.detectChanges();

    const cleanup = () => {
      window.removeEventListener('afterprint', cleanup);
      this.appRef.detachView(ref.hostView);
      ref.destroy();
      host.remove();
      document.body.classList.remove('printing');
    };
    window.addEventListener('afterprint', cleanup);
    // obrazki/SVG muszą się wyrenderować przed otwarciem okna druku
    setTimeout(() => window.print(), 50);
  }
}
