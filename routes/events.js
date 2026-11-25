const express = require('express');
const { runQuery, getOne, getAll } = require('../database/db');
const { seedDemoEvents, clearDemoEvents } = require('../database/seed');

const router = express.Router();

function validateEventInput(body) {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'Technical';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const time = typeof body.time === 'string' ? body.time.trim() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const capacity = Number(body.capacity);

  if (!title) errors.push('Event title is required.');
  if (!description) errors.push('Event description is required.');
  if (!date) errors.push('Event date is required.');
  if (!time) errors.push('Event time is required.');
  if (!location) errors.push('Event location is required.');
  if (!Number.isInteger(capacity) || capacity < 1) {
    errors.push('Event capacity must be a positive integer.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      title,
      description,
      category,
      date,
      time,
      location,
      capacity,
      is_demo: body.is_demo ? 1 : 0
    }
  };
}

// GET /api/events - Retrieve all events with participant count
router.get('/', async (req, res) => {
  try {
    const events = await getAll(`
      SELECT 
        e.*,
        COUNT(r.id) AS registered_count,
        (e.capacity - COUNT(r.id)) AS available_seats
      FROM events e
      LEFT JOIN registrations r ON e.id = r.event_id
      GROUP BY e.id
      ORDER BY e.date ASC, e.time ASC, e.id DESC
    `);

    res.status(200).json({
      success: true,
      count: events.length,
      data: events
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve events.',
      details: err.message
    });
  }
});

// POST /api/events/seed-demo - Optional demo data loader
router.post('/seed-demo', async (req, res) => {
  try {
    const result = await seedDemoEvents();
    res.status(200).json({
      success: true,
      message: result.message,
      inserted: result.inserted
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to seed demonstration events.',
      details: err.message
    });
  }
});

// DELETE /api/events/seed-demo - Clear optional demo data
router.delete('/seed-demo', async (req, res) => {
  try {
    const result = await clearDemoEvents();
    res.status(200).json({
      success: true,
      message: result.message,
      deleted: result.deleted
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to remove demonstration events.',
      details: err.message
    });
  }
});

// GET /api/events/:id - Retrieve single event with registration counts
router.get('/:id', async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        error: 'Invalid event ID.'
      });
    }

    const event = await getOne(
      `
      SELECT 
        e.*,
        COUNT(r.id) AS registered_count,
        (e.capacity - COUNT(r.id)) AS available_seats
      FROM events e
      LEFT JOIN registrations r ON e.id = r.event_id
      WHERE e.id = ?
      GROUP BY e.id
    `,
      [eventId]
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        error: 'Event not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: event
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch event details.',
      details: err.message
    });
  }
});

// POST /api/events - Create new event
router.post('/', async (req, res) => {
  try {
    const validation = validateEventInput(req.body || {});
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: validation.errors.join(' '),
        errors: validation.errors
      });
    }

    const { title, description, category, date, time, location, capacity, is_demo } = validation.data;
    const result = await runQuery(
      `INSERT INTO events (title, description, category, date, time, location, capacity, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, description, category, date, time, location, capacity, is_demo]
    );

    const created = await getOne(
      `
      SELECT 
        e.*,
        0 AS registered_count,
        e.capacity AS available_seats
      FROM events e
      WHERE e.id = ?
    `,
      [result.id]
    );

    res.status(201).json({
      success: true,
      message: 'Event created successfully.',
      data: created
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to create event.',
      details: err.message
    });
  }
});

// PUT /api/events/:id - Update existing event
router.put('/:id', async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        error: 'Invalid event ID.'
      });
    }

    const existing = await getOne(
      `
      SELECT e.*, COUNT(r.id) AS registered_count
      FROM events e
      LEFT JOIN registrations r ON e.id = r.event_id
      WHERE e.id = ?
      GROUP BY e.id
    `,
      [eventId]
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Event not found.'
      });
    }

    const validation = validateEventInput(req.body || {});
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: validation.errors.join(' '),
        errors: validation.errors
      });
    }

    const { title, description, category, date, time, location, capacity } = validation.data;

    if (capacity < existing.registered_count) {
      return res.status(400).json({
        success: false,
        error: `Capacity cannot be reduced below current registered participant count (${existing.registered_count}).`
      });
    }

    await runQuery(
      `UPDATE events
       SET title = ?, description = ?, category = ?, date = ?, time = ?, location = ?, capacity = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [title, description, category, date, time, location, capacity, eventId]
    );

    const updated = await getOne(
      `
      SELECT 
        e.*,
        COUNT(r.id) AS registered_count,
        (e.capacity - COUNT(r.id)) AS available_seats
      FROM events e
      LEFT JOIN registrations r ON e.id = r.event_id
      WHERE e.id = ?
      GROUP BY e.id
    `,
      [eventId]
    );

    res.status(200).json({
      success: true,
      message: 'Event updated successfully.',
      data: updated
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to update event.',
      details: err.message
    });
  }
});

// DELETE /api/events/:id - Delete event and cascade registrations
router.delete('/:id', async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        error: 'Invalid event ID.'
      });
    }

    const existing = await getOne('SELECT * FROM events WHERE id = ?', [eventId]);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Event not found.'
      });
    }

    await runQuery('DELETE FROM events WHERE id = ?', [eventId]);

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully.'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete event.',
      details: err.message
    });
  }
});

module.exports = router;
