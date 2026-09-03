import { Controller, Get } from '@nestjs/common';

/**
 * Public root + health routes (no auth). Handy for "is it up?" checks and load
 * balancers. Everything else lives under /api/<module>.
 */
@Controller()
export class AppController {
  @Get()
  root() {
    return {
      name: 'BusinessOS API',
      status: 'ok',
      wedge: 'AI Collections Clerk',
      endpoints: [
        'POST /api/auth/login',
        'GET  /api/customers',
        'GET  /api/customers/:id',
        'GET  /api/invoices/open',
        'GET  /api/reminders/drafted',
        'POST /api/reminders/:id/approve',
        'GET  /api/health',
      ],
    };
  }

  @Get('health')
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}
