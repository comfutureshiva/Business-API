import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { ServeStaticModule } from '@nestjs/serve-static';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { join } from 'path';
import IORedis from 'ioredis';
import { AppController } from './app.controller';
import configuration from './config/configuration';
import { PrismaModule } from './common/prisma/prisma.module';
import { TenantInterceptor } from './common/tenant/tenant.interceptor';
import { SeedService } from './common/seed/seed.service';
import { AuthModule } from './modules/auth/auth.module';
import { CustomersModule } from './modules/customers/customers.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { RemindersModule } from './modules/reminders/reminders.module';
import { AiModule } from './modules/ai/ai.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { SettingsModule } from './modules/settings/settings.module';
import { AdminModule } from './modules/admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    // Serve the app (index.html) and admin panel (admin.html) from the same
    // server as the API — one URL, no separate static host. /api/* stays routed.
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api*'],
    }),
    BullModule.forRootAsync({
      useFactory: () => {
        // Hosted providers (Railway, Upstash) give a single REDIS_URL.
        // Locally we fall back to host/port.
        const url = process.env.REDIS_URL;
        const connection = url
          ? new IORedis(url, { maxRetriesPerRequest: null })
          : {
              host: process.env.REDIS_HOST ?? 'localhost',
              port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
            };
        return { connection };
      },
    }),
    PrismaModule,
    AuthModule,
    CustomersModule,
    InvoicesModule,
    RemindersModule,
    AiModule,
    AssistantModule,
    QuotationsModule,
    InventoryModule,
    ExpensesModule,
    SuppliersModule,
    SettingsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    // Sets the tenant context after the auth guard runs (see TenantInterceptor).
    { provide: APP_INTERCEPTOR, useClass: TenantInterceptor },
    SeedService,
  ],
})
export class AppModule {}
