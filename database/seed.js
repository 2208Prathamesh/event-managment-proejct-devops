const { initDb, runQuery, getAll, closeDb } = require('./db');

const DEMO_EVENTS = [
  {
    title: '[DEMO] Cloud Native & Docker Workshop',
    description:
      'Hands-on college laboratory session covering containerization, Dockerfile multi-stage builds, Docker Compose volumes, and automated GitHub Actions CI workflows.',
    category: 'Workshop',
    date: '2026-12-10',
    time: '10:00',
    location: 'Computer Engineering Lab 3, Block B',
    capacity: 40,
    is_demo: 1
  },
  {
    title: '[DEMO] Annual Inter-College Hackathon',
    description:
      '24-hour software engineering sprint focused on campus automation, developer productivity tools, and open-source infrastructure.',
    category: 'Hackathon',
    date: '2026-12-18',
    time: '09:00',
    location: 'Main Auditorium, Academic Complex',
    capacity: 60,
    is_demo: 1
  },
  {
    title: '[DEMO] CI/CD & Site Reliability Seminar',
    description:
      'Technical seminar on continuous integration testing, zero-downtime deployment patterns, observability metrics, and incident response.',
    category: 'Seminar',
    date: '2026-12-22',
    time: '14:30',
    location: 'Seminar Hall 1, IT Department',
    capacity: 50,
    is_demo: 1
  }
];

async function seedDemoEvents() {
  const existing = await getAll('SELECT id FROM events WHERE is_demo = 1');
  if (existing.length > 0) {
    return { inserted: 0, message: 'Demonstration events already exist.' };
  }

  let inserted = 0;
  for (const ev of DEMO_EVENTS) {
    await runQuery(
      `INSERT INTO events (title, description, category, date, time, location, capacity, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [ev.title, ev.description, ev.category, ev.date, ev.time, ev.location, ev.capacity, ev.is_demo]
    );
    inserted++;
  }

  return { inserted, message: `Seeded ${inserted} optional demonstration events.` };
}

async function clearDemoEvents() {
  const result = await runQuery('DELETE FROM events WHERE is_demo = 1');
  return { deleted: result.changes, message: `Removed ${result.changes} demonstration events.` };
}

if (require.main === module) {
  (async () => {
    try {
      await initDb();
      const res = await seedDemoEvents();
      console.log(res.message);
      await closeDb();
    } catch (err) {
      console.error('Failed to seed demo data:', err);
      process.exit(1);
    }
  })();
}

module.exports = {
  DEMO_EVENTS,
  seedDemoEvents,
  clearDemoEvents
};
