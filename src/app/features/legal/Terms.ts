import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { responsible, termsVersion } from '../../core/Legal';

@Component({
  selector: 'app-terms',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './Terms.html',
})
export class Terms {
  protected readonly who = responsible;
  protected readonly version = termsVersion;
}
