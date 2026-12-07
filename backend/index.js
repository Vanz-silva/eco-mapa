// Entrada para a Vercel (detecção automática de Express: exporta o app como default).
// Em desenvolvimento local continue usando "npm run dev" (src/server.js).
import express from 'express'; // necessário para a Vercel reconhecer o projeto como Express
import { createApp } from './src/app.js';

void express;
const app = createApp();
export default app;
