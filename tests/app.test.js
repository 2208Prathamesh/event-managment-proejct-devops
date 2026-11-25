process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const { app } = require('../server');
const { initDb, runQuery, closeDb } = require('../database/db');

beforeAll(async () => {
  await initDb(':memory:');
});

beforeEach(async () => {
  await runQuery('DELETE FROM registrations');
  await runQuery('DELETE FROM events');
});

afterAll(async () => {
  await closeDb();
});

describe('EventHub Automated Test Suite', () => {
  describe('1. Health & Stats Endpoints', () => {
    test('GET /api/health returns 200 and connected database status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('healthy');
      expect(res.body.database).toBe('connected');
    });

    test('GET /api/stats returns accurate system totals', async () => {
      const res = await request(app).get('/api/stats');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({
        total_events: 0,
        total_capacity: 0,
        total_registrations: 0,
        available_seats: 0
      });
    });
  });

  describe('2. Event Creation & Invalid Event Input Handling', () => {
    test('POST /api/events creates a valid event and returns 201', async () => {
      const payload = {
        title: 'DevOps CI/CD Workshop',
        description: 'Hands-on session on GitHub Actions and Docker Compose.',
        category: 'Workshop',
        date: '2026-12-15',
        time: '10:30',
        location: 'Computer Lab 2',
        capacity: 30
      };

      const res = await request(app).post('/api/events').send(payload);
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.title).toBe(payload.title);
      expect(res.body.data.capacity).toBe(30);
      expect(res.body.data.registered_count).toBe(0);
      expect(res.body.data.available_seats).toBe(30);
    });

    test('POST /api/events rejects missing required fields with 400', async () => {
      const res = await request(app).post('/api/events').send({
        title: '',
        description: 'Missing fields test'
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
      expect(res.body.errors.length).toBeGreaterThan(0);
    });

    test('POST /api/events rejects zero or negative capacity with 400', async () => {
      const res = await request(app).post('/api/events').send({
        title: 'Invalid Capacity Event',
        description: 'Testing capacity check',
        category: 'Technical',
        date: '2026-12-15',
        time: '11:00',
        location: 'Hall A',
        capacity: 0
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toMatch(/capacity must be a positive integer/i);
    });
  });

  describe('3. Event Retrieval', () => {
    test('GET /api/events and GET /api/events/:id retrieve created events', async () => {
      const createRes = await request(app).post('/api/events').send({
        title: 'Cloud Architecture Seminar',
        description: 'Container orchestration fundamentals.',
        category: 'Seminar',
        date: '2026-12-20',
        time: '14:00',
        location: 'Auditorium 1',
        capacity: 50
      });
      const eventId = createRes.body.data.id;

      const listRes = await request(app).get('/api/events');
      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.count).toBe(1);
      expect(listRes.body.data[0].title).toBe('Cloud Architecture Seminar');

      const singleRes = await request(app).get(`/api/events/${eventId}`);
      expect(singleRes.statusCode).toBe(200);
      expect(singleRes.body.data.id).toBe(eventId);
    });

    test('GET /api/events/:id returns 404 for non-existent event', async () => {
      const res = await request(app).get('/api/events/9999');
      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('4. Event Update and Deletion', () => {
    test('PUT /api/events/:id updates an existing event', async () => {
      const createRes = await request(app).post('/api/events').send({
        title: 'Initial Title',
        description: 'Initial Description',
        category: 'Technical',
        date: '2026-12-10',
        time: '09:00',
        location: 'Room 101',
        capacity: 25
      });
      const eventId = createRes.body.data.id;

      const updateRes = await request(app).put(`/api/events/${eventId}`).send({
        title: 'Updated DevOps Title',
        description: 'Updated Description',
        category: 'Workshop',
        date: '2026-12-11',
        time: '10:00',
        location: 'Room 202',
        capacity: 40
      });

      expect(updateRes.statusCode).toBe(200);
      expect(updateRes.body.success).toBe(true);
      expect(updateRes.body.data.title).toBe('Updated DevOps Title');
      expect(updateRes.body.data.capacity).toBe(40);
    });

    test('DELETE /api/events/:id removes the event', async () => {
      const createRes = await request(app).post('/api/events').send({
        title: 'Temporary Event',
        description: 'To be deleted',
        category: 'Technical',
        date: '2026-12-12',
        time: '15:00',
        location: 'Lab 4',
        capacity: 15
      });
      const eventId = createRes.body.data.id;

      const delRes = await request(app).delete(`/api/events/${eventId}`);
      expect(delRes.statusCode).toBe(200);
      expect(delRes.body.success).toBe(true);

      const getRes = await request(app).get(`/api/events/${eventId}`);
      expect(getRes.statusCode).toBe(404);
    });
  });

  describe('5. Participant Registration & Validation', () => {
    let sampleEventId;

    beforeEach(async () => {
      const ev = await request(app).post('/api/events').send({
        title: 'Linux Kernel Bootcamp',
        description: 'Deep dive into namespaces and cgroups.',
        category: 'Workshop',
        date: '2026-12-18',
        time: '10:00',
        location: 'Systems Lab',
        capacity: 2
      });
      sampleEventId = ev.body.data.id;
    });

    test('POST /api/registrations registers a participant and increments event count', async () => {
      const regRes = await request(app).post('/api/registrations').send({
        event_id: sampleEventId,
        full_name: 'Prathamesh Barbole',
        email: 'prathamesh@college.edu',
        phone: '9876543210',
        department: 'Computer Engineering',
        year_of_study: 'Third Year (TE)'
      });

      expect(regRes.statusCode).toBe(201);
      expect(regRes.body.success).toBe(true);
      expect(regRes.body.data.email).toBe('prathamesh@college.edu');
      expect(regRes.body.data.event_title).toBe('Linux Kernel Bootcamp');

      const eventRes = await request(app).get(`/api/events/${sampleEventId}`);
      expect(eventRes.body.data.registered_count).toBe(1);
      expect(eventRes.body.data.available_seats).toBe(1);
    });

    test('POST /api/registrations prevents duplicate registration for the same event (409)', async () => {
      const participant = {
        event_id: sampleEventId,
        full_name: 'Riya Sharma',
        email: 'riya.sharma@college.edu',
        phone: '9123456780',
        department: 'Information Technology',
        year_of_study: 'Final Year (BE)'
      };

      const firstRes = await request(app).post('/api/registrations').send(participant);
      expect(firstRes.statusCode).toBe(201);

      const duplicateRes = await request(app)
        .post('/api/registrations')
        .send({
          ...participant,
          email: 'RIYA.SHARMA@college.edu'
        });

      expect(duplicateRes.statusCode).toBe(409);
      expect(duplicateRes.body.success).toBe(false);
      expect(duplicateRes.body.error).toMatch(/already registered/i);
    });

    test('POST /api/registrations enforces event capacity limit (400)', async () => {
      await request(app).post('/api/registrations').send({
        event_id: sampleEventId,
        full_name: 'Student One',
        email: 'student1@college.edu',
        phone: '9000000001',
        department: 'Computer Engineering',
        year_of_study: 'Second Year (SE)'
      });

      await request(app).post('/api/registrations').send({
        event_id: sampleEventId,
        full_name: 'Student Two',
        email: 'student2@college.edu',
        phone: '9000000002',
        department: 'Computer Engineering',
        year_of_study: 'Second Year (SE)'
      });

      const overCapacityRes = await request(app).post('/api/registrations').send({
        event_id: sampleEventId,
        full_name: 'Student Three',
        email: 'student3@college.edu',
        phone: '9000000003',
        department: 'Computer Engineering',
        year_of_study: 'Third Year (TE)'
      });

      expect(overCapacityRes.statusCode).toBe(400);
      expect(overCapacityRes.body.success).toBe(false);
      expect(overCapacityRes.body.error).toMatch(/capacity has been reached/i);
    });

    test('POST /api/registrations rejects invalid email and missing fields (400)', async () => {
      const invalidEmailRes = await request(app).post('/api/registrations').send({
        event_id: sampleEventId,
        full_name: 'Invalid Email User',
        email: 'not-an-email',
        phone: '9876543210'
      });

      expect(invalidEmailRes.statusCode).toBe(400);
      expect(invalidEmailRes.body.success).toBe(false);
      expect(invalidEmailRes.body.error).toMatch(/valid email address/i);

      const missingFieldsRes = await request(app).post('/api/registrations').send({
        event_id: sampleEventId,
        full_name: '',
        email: '',
        phone: ''
      });

      expect(missingFieldsRes.statusCode).toBe(400);
      expect(missingFieldsRes.body.success).toBe(false);
    });
  });
});
