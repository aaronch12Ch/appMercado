import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { AdminApi, User, userPageSize } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { Dialog } from '../../core/Dialog';
import { Role } from '../../core/Session';
import { fadingMessage } from '../../core/FadingMessage';

@Component({
  selector: 'app-admin-users',
  imports: [Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './AdminUsers.html',
})
export class AdminUsers {
  private readonly api = inject(AdminApi);

  protected readonly roles: Record<Role, string> = {
    ADMIN: 'Administrador',
    WORKER: 'Trabajador',
    COURIER: 'Repartidor',
    CLIENT: 'Cliente',
  };
  protected readonly invitable: Role[] = ['WORKER', 'COURIER', 'ADMIN'];
  protected readonly allRoles: Role[] = ['CLIENT', 'WORKER', 'COURIER', 'ADMIN'];

  protected readonly users = signal<User[]>([]);
  protected readonly more = signal(false);
  protected readonly deleting = signal<number | null>(null);
  protected readonly inviting = signal(false);
  protected readonly changing = signal<User | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly notice = fadingMessage();
  private pages = 1;

  /** Carga los usuarios. */
  constructor() {
    this.load();
  }

  /** Pide de nuevo todas las páginas que se están mostrando. */
  protected load(): void {
    forkJoin(Array.from({ length: this.pages }, (_, page) => this.api.users(page))).subscribe({
      next: (found) => {
        this.users.set(found.flat());
        this.more.set(found[found.length - 1].length === userPageSize);
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /** Muestra una página más. */
  protected showMore(): void {
    this.pages++;
    this.load();
  }

  /** Abre la ventana para invitar. */
  protected openInvite(): void {
    this.problem.set('');
    this.inviting.set(true);
  }

  /**
   * Abre la ventana para cambiar el rol.
   * @param user usuario elegido.
   */
  protected openRole(user: User): void {
    this.problem.set('');
    this.changing.set(user);
  }

  /** Cierra las ventanas abiertas. */
  protected close(): void {
    this.problem.set('');
    this.inviting.set(false);
    this.changing.set(null);
  }

  /**
   * Valida y envía una invitación.
   * @param event envío del formulario.
   * @param name nombre.
   * @param email correo.
   * @param role rol.
   */
  protected invite(event: Event, name: string, email: string, role: string): void {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !role) {
      this.problem.set('Escribe el nombre, el correo y el rol.');
      return;
    }
    this.run(this.api.invite(name.trim(), email.trim(), role as Role), 'Invitación enviada.');
  }

  /**
   * Cambia el rol de un usuario.
   * @param user usuario.
   * @param role rol nuevo.
   */
  protected changeRole(user: User, role: string): void {
    this.run(this.api.changeRole(user.id, role as Role), `Rol de ${user.name} cambiado.`);
  }

  /**
   * Desbloquea una cuenta.
   * @param user usuario.
   */
  protected unlock(user: User): void {
    this.run(this.api.unlock(user.id), `${user.name} puede volver a intentar entrar.`);
  }

  /**
   * Reenvía la invitación.
   * @param user usuario.
   */
  protected resend(user: User): void {
    this.run(this.api.resendInvitation(user.id), 'Invitación reenviada.');
  }

  /**
   * Borra un usuario.
   * @param user usuario.
   */
  protected remove(user: User): void {
    this.run(this.api.deleteUser(user.id), `${user.name} eliminado.`);
  }

  /**
   * Ejecuta una acción y, al terminar bien, avisa y recarga la lista.
   * @param request petición a ejecutar.
   * @param done mensaje de éxito.
   */
  private run(request: Observable<unknown>, done: string): void {
    this.sending.set(true);
    this.problem.set('');
    this.notice.set('');
    request.subscribe({
      next: () => {
        this.sending.set(false);
        this.deleting.set(null);
        this.notice.set(done);
        this.close();
        this.load();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.deleting.set(null);
        this.problem.set(errorMessage(error));
      },
    });
  }
}
