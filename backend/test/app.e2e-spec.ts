import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { OrderStatus, PaymentMethod, PaymentStatus, UserRole } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AdminModule } from '../src/admin/admin.module';
import { AuthModule } from '../src/auth/auth.module';
import { CatalogModule } from '../src/catalog/catalog.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { createValidationPipe } from '../src/common/pipes/validation.pipe';
import { MailModule } from '../src/mail/mail.module';
import { MailService } from '../src/mail/mail.service';
import { OrdersModule } from '../src/orders/orders.module';
import { PaymentsModule } from '../src/payments/payments.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Saniya API (e2e with mocked Prisma)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let prismaMock: any;

  const customerUser = {
    id: 'user-customer-1',
    email: 'marie.kouadio@email.com',
    firstName: 'Marie',
    lastName: 'Kouadio',
    phone: '06 00 00 00 00',
    role: UserRole.CUSTOMER,
    newsletterOptIn: true,
    isAnonymized: false,
    createdAt: new Date(),
  };

  beforeAll(async () => {
    prismaMock = {
      user: {
        findUnique: jest.fn(({ where }) => {
          if (where.id === customerUser.id) return Promise.resolve(customerUser);
          return Promise.resolve(null);
        }),
      },
      range: {
        findMany: jest.fn().mockResolvedValue([
          { slug: 'corps', name: 'Gamme Corps', _count: { products: 3 } },
          { slug: 'cheveux', name: 'Gamme Cheveux', _count: { products: 3 } },
          { slug: 'pure', name: 'Gamme Pure', _count: { products: 3 } },
        ]),
      },
      need: {
        findMany: jest.fn().mockResolvedValue([
          { slug: 'hydratation', name: 'Hydratation', _count: { products: 4 } },
          { slug: 'nutrition', name: 'Nutrition', _count: { products: 5 } },
          { slug: 'reparation', name: 'Réparation', _count: { products: 3 } },
          { slug: 'apaisement', name: 'Apaisement', _count: { products: 2 } },
        ]),
      },
      product: {
        aggregate: jest.fn().mockResolvedValue({
          _min: { priceCents: 1290 },
          _max: { priceCents: 1890 },
        }),
      },
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ord-1',
          number: 'SB2026-00459',
          userId: customerUser.id,
          email: customerUser.email,
          phone: '06 00 00 00 00',
          status: OrderStatus.PENDING_PAYMENT,
          paymentMethod: PaymentMethod.CARD,
          paymentStatus: PaymentStatus.PENDING,
          shippingMethodCode: 'HOME',
          shippingAddress: {
            firstName: 'Marie',
            lastName: 'Kouadio',
            line1: '15 Rue des Palmiers',
            postalCode: '75012',
            city: 'Paris',
            country: 'FR',
            phone: '06 00 00 00 00',
          },
          subtotalCents: 5170,
          discountCents: 0,
          shippingCents: 490,
          codFeeCents: 0,
          totalCents: 5660,
          guestAccessToken: 'guest-tok-123',
          createdAt: new Date(),
          items: [
            {
              productId: 'p1',
              productName: 'Chantilly de Mangue',
              volumeMl: 200,
              imageUrl: '/uploads/products/mangue.png',
              unitPriceCents: 1890,
              quantity: 1,
            },
          ],
          statusHistory: [],
        }),
        update: jest.fn().mockResolvedValue({
          id: 'ord-1',
          number: 'SB2026-00459',
          paymentStatus: PaymentStatus.FAILED,
        }),
      },
    };

    const mailMock = {
      sendWelcome: jest.fn(),
      sendOrderConfirmation: jest.fn(),
      sendOrderShipped: jest.fn(),
      sendOrderDelivered: jest.fn(),
      sendPasswordReset: jest.fn(),
      sendContactAck: jest.fn(),
      sendContactAdmin: jest.fn(),
      sendNewsletterWelcome: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: 'test_secret',
              PAYMENT_MODE: 'mock',
            }),
          ],
        }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
        JwtModule.register({}),
        PrismaModule,
        MailModule,
        AuthModule,
        CatalogModule,
        OrdersModule,
        PaymentsModule,
        AdminModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(MailService)
      .useValue(mailMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(createValidationPipe());
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/catalog/facets returns exact facets counts', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/catalog/facets')
      .expect(200);
    expect(res.body.ranges).toHaveLength(3);
    expect(res.body.needs).toHaveLength(4);
    expect(res.body.price).toEqual({ min: 1290, max: 1890 });
  });

  it('GET /api/admin/stats returns 403 Forbidden for CUSTOMER role', async () => {
    const token = await jwtService.signAsync(
      { sub: customerUser.id, email: customerUser.email, role: 'CUSTOMER' },
      { secret: 'test_secret' },
    );

    const res = await request(app.getHttpServer())
      .get('/api/admin/stats')
      .set('Cookie', [`sb_access=${token}`])
      .expect(403);

    expect(res.body.statusCode).toBe(403);
    expect(res.body.message).toContain('administrateur');
  });

  it('POST /api/payments/mock/confirm declines card ending in 0002', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/payments/mock/confirm')
      .send({
        orderNumber: 'SB2026-00459',
        guestAccessToken: 'guest-tok-123',
        cardNumber: '4000000000000002',
      })
      .expect(200);

    expect(res.body).toEqual({
      status: 'FAILED',
      orderNumber: 'SB2026-00459',
      message: 'Paiement refusé par votre banque (carte de test refusée).',
    });
  });

  it('GET /api/orders/:number/invoice?token= generates a valid PDF', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/orders/SB2026-00459/invoice?token=guest-tok-123')
      .expect(200);

    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.body.slice(0, 4).toString()).toBe('%PDF');
  });
});
