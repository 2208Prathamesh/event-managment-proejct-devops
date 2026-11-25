require('dotenv').config();
const express = require('express');
const path = require('path');
const { initDb, getOne } = require('./database/db');
const { seedDemoEvents } = require('./database/seed');
const eventsRouter = require('./routes/events');
const registrationsRouter = require('./routes/registrations');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint for CI/CD and Docker healthcheck
app.get('/api/health', async (req, res) => {
  try {
    const dbCheck = await getOne('SELECT 1 AS ok');
    res.status(200).json({
      status: 'healthy',
      service: 'EventHub API',
      database: dbCheck && dbCheck.ok === 1 ? 'connected' : 'unknown',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(503).json({
      status: 'unhealthy',
      service: 'EventHub API',
      database: 'disconnected',
      error: err.message
    });
  }
});

// Summary metrics endpoint
app.get('/api/stats', async (req, res) => {
  try {
    const eventStats = await getOne(`
      SELECT 
        COUNT(*) AS total_events,
        COALESCE(SUM(capacity), 0) AS total_capacity
      FROM events
    `);
    const regStats = await getOne(`
      SELECT COUNT(*) AS total_registrations FROM registrations
    `);

    const totalEvents = eventStats ? eventStats.total_events : 0;
    const totalCapacity = eventStats ? eventStats.total_capacity : 0;
    const totalRegistrations = regStats ? regStats.total_registrations : 0;

    res.status(200).json({
      success: true,
      data: {
        total_events: totalEvents,
        total_capacity: totalCapacity,
        total_registrations: totalRegistrations,
        available_seats: Math.max(0, totalCapacity - totalRegistrations)
      }
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to compute metrics.'
    });
  }
});

app.use('/api/events', eventsRouter);
app.use('/api/registrations', registrationsRouter);

// Serve index.html for root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  await initDb();
  if (process.env.SEED_DEMO_DATA === 'true') {
    await seedDemoEvents();
  }
  return app.listen(PORT, () => {
    console.log(`EventHub server running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start EventHub server:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
