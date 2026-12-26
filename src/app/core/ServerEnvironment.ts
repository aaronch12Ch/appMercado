/** Solo para el servidor: dirección de ApiGateway según el ambiente. */
export const configuredApi = () => (process.env['API_URL'] || 'http://localhost:8080').replace(/\/+$/, '');
