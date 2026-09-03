import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const query = jest.fn();

  const dataSource = {
    query,
  } as unknown as DataSource;

  const service = new HealthService(dataSource);

  beforeEach(() => {
    query.mockReset();
  });

  it('returns a healthy application status', () => {
    const health = service.getHealth();

    expect(health.status).toBe('ok');
    expect(health.service).toBe('tourist-safety-api');
    expect(health.timestamp).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(health.timestamp))).toBe(false);
    expect(health.uptimeSeconds).toEqual(expect.any(Number));
    expect(health.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('returns ready when the database responds', async () => {
    query.mockResolvedValueOnce([{ result: 1 }]);

    await expect(service.getReadiness()).resolves.toEqual({
      status: 'ok',
      service: 'tourist-safety-api',
      database: 'up',
      timestamp: expect.any(String),
    });

    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns service unavailable when the database query fails', async () => {
    query.mockRejectedValueOnce(new Error('database connection lost'));

    await expect(service.getReadiness()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
