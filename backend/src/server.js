import { envConfig } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(envConfig.port, () => {
  console.log(`CyberCoreTechShop backend listening on http://localhost:${envConfig.port}`);
});
