import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CatalogService } from './catalog.service';

describe('CatalogService.createRestockRequest', () => {
  let service: CatalogService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      product: {
        findFirst: jest.fn(),
      },
      restockRequest: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new CatalogService(prismaMock);
  });

  it('throws NotFoundException when product does not exist', async () => {
    prismaMock.product.findFirst.mockResolvedValue(null);
    await expect(
      service.createRestockRequest('unknown', { email: 'client@example.com' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException when product is in stock and not coming soon', async () => {
    prismaMock.product.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Chantilly',
      stock: 5,
      isComingSoon: false,
    });
    await expect(
      service.createRestockRequest('chantilly', { email: 'client@example.com' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates a new restock request for an out-of-stock product', async () => {
    prismaMock.product.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Chantilly',
      stock: 0,
      isComingSoon: false,
    });
    prismaMock.restockRequest.findUnique.mockResolvedValue(null);
    prismaMock.restockRequest.create.mockResolvedValue({ id: 'r1' });

    const res = await service.createRestockRequest('chantilly', {
      email: ' Client@Example.com ',
      customerName: ' Marie ',
    });

    expect(res.ok).toBe(true);
    expect(res.alreadySubscribed).toBe(false);
    expect(prismaMock.restockRequest.create).toHaveBeenCalledWith({
      data: {
        productId: 'p1',
        email: 'client@example.com',
        customerName: 'Marie',
      },
    });
  });

  it('returns alreadySubscribed when pending request already exists', async () => {
    prismaMock.product.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Chantilly',
      stock: 10,
      isComingSoon: true,
    });
    prismaMock.restockRequest.findUnique.mockResolvedValue({
      id: 'r1',
      notifiedAt: null,
      customerName: 'Marie',
    });

    const res = await service.createRestockRequest('chantilly', {
      email: 'client@example.com',
    });

    expect(res.ok).toBe(true);
    expect(res.alreadySubscribed).toBe(true);
    expect(prismaMock.restockRequest.create).not.toHaveBeenCalled();
  });

  it('resets notifiedAt when re-subscribing after prior notification', async () => {
    prismaMock.product.findFirst.mockResolvedValue({
      id: 'p1',
      name: 'Chantilly',
      stock: 0,
      isComingSoon: false,
    });
    prismaMock.restockRequest.findUnique.mockResolvedValue({
      id: 'r1',
      notifiedAt: new Date('2026-01-01'),
      customerName: 'Marie',
    });
    prismaMock.restockRequest.update.mockResolvedValue({ id: 'r1' });

    const res = await service.createRestockRequest('chantilly', {
      email: 'client@example.com',
      customerName: 'Marie Dupont',
    });

    expect(res.ok).toBe(true);
    expect(res.alreadySubscribed).toBe(false);
    expect(prismaMock.restockRequest.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: expect.objectContaining({
        notifiedAt: null,
        customerName: 'Marie Dupont',
      }),
    });
  });
});
