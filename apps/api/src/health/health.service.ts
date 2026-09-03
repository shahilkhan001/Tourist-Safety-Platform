import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
  service: 'tourist-safety-api';
  timestamp: string;
  uptimeSeconds: number;
}

@Injectable()
export class HealthService {
  getHealth(): HealthStatus {
    return {
      status: 'ok',
      service: 'tourist-safety-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
