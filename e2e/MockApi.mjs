// API simulada para las pruebas de navegador. Guarda estado para recorrer un pedido entre los tres tipos de persona.
// No demuestra que el backend real cumpla el mismo contrato. Ningún dato es real.
import { createServer } from 'node:http';

const port = Number(process.env['MOCK_PORT'] || 8299);
const zone = { id: 1, name: 'Zona Centro', deliveryFee: 25, includedKm: 2, feePerKm: 7 };
const market = { id: 1, zoneId: 1, name: 'Mercado San Juan', address: 'Calle de ejemplo 12', latitude: null, longitude: null };
const stall = { id: 2, marketId: 1, name: 'Frutas Lupita', number: '6', imageUrl: null, open: true, version: 1 };
const offer = {
  id: 4, stallId: 2, productId: 1, productName: 'Jitomate', categoryId: 1, unit: 'KILOGRAM',
  imageUrl: null, quality: 'FIRST', price: 30, available: true, version: 1,
};
const roles = { client: 'CLIENT', worker: 'WORKER', courier: 'COURIER', admin: 'ADMIN' };
const users = [
  { id: 1, name: 'Persona Principal', email: 'admin@example.test', phone: null, roles: ['ADMIN'], main: true, enabled: true, invitationPending: false },
  { id: 9, name: 'Trabajadora de Ejemplo', email: 'worker@example.test', phone: '5500000000', roles: ['WORKER'], main: false, enabled: true, invitationPending: true },
];

let order;
let availability;
const challenges = new Map();

function reset() {
  order = null;
  availability = { available: false, zoneId: null };
}
reset();

const parts = () => [{ id: 1, stallId: 2, status: order.partStatus, rejectReason: null, items: order.items }];
const clientOrder = () => ({ ...order.data, parts: parts() });
const stallOrder = () => ({
  id: 1, orderId: 1, status: order.partStatus, orderStatus: order.data.status, createdAt: order.data.createdAt, items: order.items,
});
const delivery = () => ({
  orderId: 1, status: order.data.status, marketName: market.name, marketAddress: market.address,
  address: order.data.deliveryAddress, deliveryFee: zone.deliveryFee, total: order.data.total,
  stops: [{ stallId: 2, stallName: stall.name, stallNumber: stall.number, amount: order.data.total - zone.deliveryFee, items: order.items }],
});

function place(body) {
  const items = body.items.map((line) => ({
    stallProductId: line.stallProductId, productName: offer.productName, quality: offer.quality, unit: offer.unit,
    unitPrice: offer.price, quantity: line.quantity,
  }));
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, zone.deliveryFee);
  order = {
    items,
    partStatus: 'PENDING',
    taken: false,
    data: {
      id: 1, marketId: 1, status: 'PLACED', deliveryAddress: body.address, deliveryCode: '0042', deliveryFee: zone.deliveryFee,
      discount: 0, total, cancelReason: null, decisionPending: false, createdAt: new Date().toISOString(),
      paymentMethod: body.paymentMethod ?? 'CASH', paymentReported: false, paid: false, paidAmount: null,
    },
  };
}

const routes = {
  'GET /zones': () => [zone],
  'GET /markets': () => [market],
  'GET /markets/1': () => market,
  'GET /stalls': () => [stall],
  'GET /stalls/mine': () => stall,
  'GET /stalls/2': () => stall,
  'GET /stalls/2/members': () => [9],
  'GET /categories': () => [{ id: 1, name: 'Verduras' }],
  'GET /products': () => [{ id: 1, categoryId: 1, name: 'Jitomate', unit: 'KILOGRAM', imageUrl: null }],
  'GET /markets/1/products': () => [offer],
  'GET /stalls/2/products': () => [offer],
  'GET /stalls/2/reward-program': () => ({
    stallId: 2, pesosPerPoint: 10, active: true,
    rewards: [{ id: 8, stallId: 2, name: 'Descuento de la casa', pointsCost: 50, discount: 10, active: true }],
  }),
  'GET /rewards/balances': () => [{ stallId: 2, balance: 20 }],
  'GET /users': () => users,
  'GET /payment-account': () => ({ clabe: '032180000118359719', bank: 'Banco de Ejemplo', holder: 'Titular de Ejemplo' }),
  'GET /settlements': () => [{ stallId: 2, owed: 90, monthlyFee: 200, feePaid: false }],
  'GET /settlements/couriers': () => [{ courierId: 9, owed: 25 }],
  'GET /media/letters': () => [],
  'POST /orders/1/payment-report': () => {
    order.data.paymentReported = true;
    return clientOrder();
  },
  'GET /audit': () => [{
    id: 1, entity: 'PRICE', action: 'UPDATED', entityId: 4, authorName: 'Trabajadora de Ejemplo', authorEmail: 'worker@example.test',
    oldValue: { price: 28, product_id: 1, quality: 'FIRST' }, newValue: { price: 30, product_id: 1, quality: 'FIRST' }, occurredAt: new Date().toISOString(),
  }],
  'GET /orders': () => (order ? [clientOrder()] : []),
  'GET /orders/1': () => (order ? clientOrder() : undefined),
  'POST /orders': (body) => {
    place(body);
    return clientOrder();
  },
  'GET /stall-orders': () => (order ? [stallOrder()] : []),
  'POST /stall-orders/1/accept': () => {
    order.partStatus = 'ACCEPTED';
    order.data.status = 'PREPARING';
    return stallOrder();
  },
  'POST /stall-orders/1/ready': () => {
    order.partStatus = 'READY';
    order.data.status = 'READY';
    return stallOrder();
  },
  'GET /deliveries/availability': () => availability,
  'PUT /deliveries/availability': (body) => (availability = body),
  'GET /deliveries/available': () =>
    order?.data.status === 'READY' && !order.taken
      ? [{ orderId: 1, marketName: market.name, marketAddress: market.address, stallCount: 1, deliveryFee: 25 }]
      : [],
  'GET /deliveries/current': () => (order?.taken && order.data.status !== 'DELIVERED' ? delivery() : undefined),
  'POST /deliveries/1/take': () => {
    order.taken = true;
    return delivery();
  },
  'POST /deliveries/1/pickup': () => {
    order.data.status = 'PICKED_UP';
    return delivery();
  },
  'POST /deliveries/1/complete': (body) => {
    if (body.code !== order.data.deliveryCode) {
      return undefined;
    }
    order.data.status = 'DELIVERED';
    return delivery();
  },
  'POST /auth/login': (body) => {
    const challengeId = `challenge-${challenges.size}`;
    challenges.set(challengeId, roles[body.email.split('@')[0]] ?? 'CLIENT');
    return { challengeId };
  },
  'POST /auth/login/verify': (body) => ({
    token: 'simulated', expiresInSeconds: 3600, renewalsLeft: 0, roles: [challenges.get(body.challengeId)],
  }),
  'POST /auth/logout': () => ({}),
};

createServer((request, response) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
    'Content-Type': 'application/json',
  };
  const send = (status, body) => {
    response.writeHead(status, headers);
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };
  if (request.method === 'OPTIONS') {
    return send(204);
  }
  let text = '';
  request.on('data', (chunk) => (text += chunk));
  request.on('end', () => {
    const path = request.url.split('?')[0].replace('/api/v1', '');
    if (path === '/__reset') {
      reset();
      return send(200, {});
    }
    const route = routes[`${request.method} ${path}`];
    const result = route?.(text ? JSON.parse(text) : undefined);
    return result === undefined ? send(404, { detail: 'No existe.' }) : send(200, result);
  });
}).listen(port, '127.0.0.1');
