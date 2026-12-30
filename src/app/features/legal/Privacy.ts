import { ChangeDetectionStrategy, Component } from '@angular/core';
import { responsible, termsVersion } from '../../core/Legal';

@Component({
  selector: 'app-privacy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './Privacy.html',
})
export class Privacy {
  protected readonly who = responsible;
  protected readonly version = termsVersion;
}
