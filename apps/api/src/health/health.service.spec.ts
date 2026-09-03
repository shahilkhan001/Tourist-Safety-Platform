import { HealthService } from './health.service';

describe('HealthService', () => {
  const service = new HealthService();

  it('returns a healthy application status', () => {
    const health = service.getHealth();

    expect(health.status).toBe('ok');
    expect(health.service).toBe('tourist-safety-api');
    expect(health.timestamp).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(health.timestamp))).toBe(false);
    expect(health.uptimeSeconds).toEqual(expect.any(Number));
    expect(health.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
