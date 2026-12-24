# SETUP

1. Clona `nachoortegazgz/marianmadridz` y usa Node.js **24.22.1**.
2. Instala dependencias bloqueadas: `npm ci`.
3. Suite completa: `npm test`.
4. Lint: `npm run lint`.
5. Capas: `npm run test:layer1` y `npm run test:layer2`.
6. Contratos SDK: `npm run verify:wix-ecom-cart-v2`, `npm run verify:wix-ecom-order-transactions` y `npm run verify:wix-tpv-native-sdk`.
7. CI de referencia: `.github/workflows/backend-offline-quality.yml` y `.github/workflows/wix-platform-guards.yml`.
8. No guardes secretos ni storage state en el repositorio; usa únicamente los secretos protegidos del workflow.
9. Los cambios GitHub no se sincronizan automáticamente al Editor Wix. Verifica cada archivo en el Editor y no publiques ni ejecutes writers contra CMS LIVE sin autorización y gates aprobados.
