const express = require('express');
const { runQuery, getOne, getAll } = require('../database/db');

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistrationInput(body) {
  const errors = [];
  const event_id = Number(body.event_id);
  const full_name = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const department = typeof body.department === 'string' && body.department.trim() ? body.department.trim() : 'General';
  const year_of_study = typeof body.year_of_study === 'string' && body.year_of_study.trim() ? body.year_of_study.trim() : 'N/A';

  if (!Number.isInteger(event_id) || event_id < 1) {
    errors.push('A valid event selection is required.');
  }
  if (!full_name) {
    errors.push('Full name is required.');
  }
  if (!email) {
    errors.push('Email address is required.');
  } else if (!EMAIL_REGEX.test(email)) {
    errors.push('Please provide a valid email address.');
  }
  if (!phone) {
    errors.push('Phone number is required.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      event_id,
      full_name,
      email,
      phone,
      department,
      year_of_study
    }
  };
}

// GET /api/registrations - List all registrations (optionally filtered by ?event_id=)
router.get('/', async (req, res) => {
  try {
    const { event_id } = req.query;
    let query = `
      SELECT 
        r.*,
        e.title AS event_title,
        e.date AS event_date,
        e.time AS event_time,
        e.location AS event_location
      FROM registrations r
      INNER JOIN events e ON r.event_id = e.id
    `;
    const params = [];

    if (event_id !== undefined && event_id !== '') {
      const parsedId = Number(event_id);
      if (!Number.isInteger(parsedId) || parsedId < 1) {
        return res.status(400).json({
          success: false,
          error: 'Invalid event_id filter.'
        });
      }
      query += ' WHERE r.event_id = ?';
      params.push(parsedId);
    }

    query += ' ORDER BY r.registered_at DESC, r.id DESC';

    const registrations = await getAll(query, params);
    res.status(200).json({
      success: true,
      count: registrations.length,
      data: registrations
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve registrations.',
      details: err.message
    });
  }
});

// POST /api/registrations - Register a participant for an event
router.post('/', async (req, res) => {
  try {
    const validation = validateRegistrationInput(req.body || {});
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: validation.errors.join(' '),
        errors: validation.errors
      });
    }

    const { event_id, full_name, email, phone, department, year_of_study } = validation.data;

    // Verify event exists and check capacity
    const event = await getOne(
      `
      SELECT 
        e.*,
        COUNT(r.id) AS registered_count
      FROM events e
      LEFT JOIN registrations r ON e.id = r.event_id
      WHERE e.id = ?
      GROUP BY e.id
    `,
      [event_id]
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        error: 'Selected event does not exist.'
      });
    }

    // Check duplicate registration for the same event (case-insensitive email)
    const existingReg = await getOne(
      'SELECT id FROM registrations WHERE event_id = ? AND LOWER(email) = LOWER(?)',
      [event_id, email]
    );

    if (existingReg) {
      return res.status(409).json({
        success: false,
        error: 'This email address is already registered for the selected event.'
      });
    }

    // Check event capacity
    if (event.registered_count >= event.capacity) {
      return res.status(400).json({
        success: false,
        error: 'Registration closed: event capacity has been reached.'
      });
    }

    const insertResult = await runQuery(
      `INSERT INTO registrations (event_id, full_name, email, phone, department, year_of_study)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [event_id, full_name, email, phone, department, year_of_study]
    );

    const createdRegistration = await getOne(
      `
      SELECT 
        r.*,
        e.title AS event_title,
        e.date AS event_date,
        e.time AS event_time,
        e.location AS event_location
      FROM registrations r
      INNER JOIN events e ON r.event_id = e.id
      WHERE r.id = ?
    `,
      [insertResult.id]
    );

    res.status(201).json({
      success: true,
      message: `Registration confirmed for ${event.title}.`,
      data: createdRegistration
    });
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({
        success: false,
        error: 'This email address is already registered for the selected event.'
      });
    }
    res.status(500).json({
      success: false,
      error: 'Failed to complete registration.',
      details: err.message
    });
  }
});

// DELETE /api/registrations/:id - Remove a participant registration (Admin utility)
router.delete('/:id', async (req, res) => {
  try {
    const regId = Number(req.params.id);
    if (!Number.isInteger(regId) || regId < 1) {
      return res.status(400).json({
        success: false,
        error: 'Invalid registration ID.'
      });
    }

    const existing = await getOne('SELECT * FROM registrations WHERE id = ?', [regId]);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Registration not found.'
      });
    }

    await runQuery('DELETE FROM registrations WHERE id = ?', [regId]);

    res.status(200).json({
      success: true,
      message: 'Participant registration removed.'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete registration.',
      details: err.message
    });
  }
});

module.exports = router;
