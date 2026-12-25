import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './AppConfig';
import { apiUrl } from './core/ApiUrl';
import { configuredApi } from './core/ServerEnvironment';
import { serverRoutes } from './ServerRoutes';

const server: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), { provide: apiUrl, useFactory: configuredApi }],
};

export const serverConfig = mergeApplicationConfig(appConfig, server);
