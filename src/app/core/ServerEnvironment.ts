/**
 * Solo en el servidor.
 * Solo para el servidor: dirección de ApiGateway según el ambiente.
 * @returns la dirección de la API según el ambiente, sin barra final.
 */
export const configuredApi = () => (process.env['API_URL'] || 'http://localhost:8080').replace(/\/+$/, '');
