import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/App';
import { serverConfig } from './app/AppConfigServer';

const bootstrap = (context: BootstrapContext) => bootstrapApplication(App, serverConfig, context);

export default bootstrap;
