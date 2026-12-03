const request = require('supertest');
const { app } = require('../server');

describe('Monitoring endpoint', () => {
  test('GET /metrics exposes Prometheus metrics', async () => {
    await request(app).get('/api/health');
    const res = await request(app).get('/metrics');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('eventhub_http_request_duration_seconds');
    expect(res.text).toContain('eventhub_process_cpu_user_seconds_total');
  });
});
