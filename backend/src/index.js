require('dotenv').config();

const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');

const { testConnection }   = require('./config/database');
const routes               = require('./routes/index');
const { errorHandler }     = require('./middleware/errorHandler');
const { iniciarCron }      = require('./utils/cronSuscripciones');

const app  = express();
const PORT = process.env.PORT || 4000;

// ── Seguridad y parsing ───────────────────────────────────
app.use(helmet());
app.use(cors({
  origin:      process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ── Health check ──────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'floricola-api', timestamp: new Date() });
});

// ── Rutas principales ─────────────────────────────────────
app.use('/api', routes);

// ── 404 ───────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: `Ruta no encontrada: ${req.method} ${req.path}` });
});

// ── Error handler global ──────────────────────────────────
app.use(errorHandler);

// ── Arrancar servidor ─────────────────────────────────────
async function start() {
  await testConnection();
  iniciarCron();
  app.listen(PORT, () => {
    console.log(`\n🌹 Florícola API corriendo en http://localhost:${PORT}`);
    console.log(`📋 Endpoints disponibles en /api`);
    console.log(`🏥 Health check en /health\n`);
  });
}

start();
