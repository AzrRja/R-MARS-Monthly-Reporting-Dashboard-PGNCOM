import { Test, TestingModule } from '@nestjs/testing';
import { DevicesService } from '../src/devices/devices.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';

/**
 * `DevicesService.update` / `updateCondition` write the acting user's id into
 * `device_condition_history.changed_by` and `lastConditionUpdatedBy`, so their
 * `user` parameter requires `userId`. `create` / `findAll` / `findOne` /
 * `remove` only need `role` + `allowedAreas`, but every call site here goes
 * through one shared, correctly-typed actor so the fixtures cannot drift out of
 * sync with the service signatures again.
 */
type AuthUser = { userId: string; role: string; allowedAreas?: string[] };

const TEST_USER_ID = 'u-device-authorization-test';

function actor(role: string, allowedAreas?: string[]): AuthUser {
  return allowedAreas
    ? { userId: TEST_USER_ID, role, allowedAreas }
    : { userId: TEST_USER_ID, role };
}

const PIC_LAMPUNG = (): AuthUser => actor('PIC', ['LAMPUNG']);
const ADMIN = (): AuthUser => actor('ADMIN');

describe('Device Authorization', () => {
  let service: DevicesService;
  let prisma: any;

  const mockPrisma = {
    device: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevicesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(DevicesService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    const dto = {
      aliasRaw: '(REG 1) LAMP_TEST',
      location: 'Lampung',
      radioType: 'PNC460 UL',
      serialNumber: 'SN001',
      subscribeNumber: '0000001',
    };

    it('allows PIC to create device in assigned area', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.create.mockResolvedValue({ id: 'd1', ...dto });
      const result = await service.create(dto as any, user);
      expect(result).toBeDefined();
      expect(mockPrisma.device.create).toHaveBeenCalled();
    });

    it('blocks PIC from creating device in another area', () => {
      const user = PIC_LAMPUNG();
      const badDto = { ...dto, location: 'Medan' };
      expect(() => service.create(badDto as any, user)).toThrow(ForbiddenException);
      expect(mockPrisma.device.create).not.toHaveBeenCalled();
    });

    it('allows ADMIN to create device in any area', async () => {
      const user = ADMIN();
      mockPrisma.device.create.mockResolvedValue({ id: 'd1', ...dto });
      const result = await service.create(dto as any, user);
      expect(result).toBeDefined();
    });

    it('blocks PIC with empty allowedAreas', () => {
      const user = actor('PIC', []);
      expect(() => service.create(dto as any, user)).toThrow(ForbiddenException);
    });

    it('handles whitespace in location (trimmed)', async () => {
      const user = PIC_LAMPUNG();
      const wsDto = { ...dto, location: '  Lampung  ' };
      mockPrisma.device.create.mockResolvedValue({ id: 'd1', ...wsDto });
      const result = await service.create(wsDto as any, user);
      expect(result).toBeDefined();
    });

    it('blocks PIC for unknown location', () => {
      const user = PIC_LAMPUNG();
      const badDto = { ...dto, location: 'Jakarta' };
      expect(() => service.create(badDto as any, user)).toThrow(ForbiddenException);
    });

    it('blocks PIC for removed area JAMBI', () => {
      const user = actor('PIC', ['JAMBI']);
      const jambiDto = { ...dto, location: 'Jambi', aliasRaw: '(REG 1) JMB_TEST' };
      expect(() => service.create(jambiDto as any, user)).toThrow(ForbiddenException);
    });

    it('blocks PIC for removed area BENGKULU', () => {
      const user = actor('PIC', ['BENGKULU']);
      const bklDto = { ...dto, location: 'Bengkulu', aliasRaw: '(REG 1) BKL_TEST' };
      expect(() => service.create(bklDto as any, user)).toThrow(ForbiddenException);
    });
  });

  describe('findAll', () => {
    it('returns all devices for ADMIN', async () => {
      const user = ADMIN();
      mockPrisma.device.findMany.mockResolvedValue([{ id: 'd1' }]);
      const result = await service.findAll(user);
      expect(result.length).toBe(1);
    });

    it('returns empty array for PIC with no allowedAreas', async () => {
      const user = actor('PIC', []);
      const result = await service.findAll(user);
      expect(result).toEqual([]);
      expect(mockPrisma.device.findMany).not.toHaveBeenCalled();
    });

    it('filters by location OR prefix for PIC', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findMany.mockResolvedValue([{ id: 'd1' }]);
      await service.findAll(user);
      const call = mockPrisma.device.findMany.mock.calls[0][0];
      expect(call.where.OR).toBeDefined();
      expect(call.where.OR.some((c: any) => c.location)).toBe(true);
      expect(call.where.OR.some((c: any) => c.aliasRaw)).toBe(true);
    });
  });

  describe('update', () => {
    it('blocks PIC from updating device in another area', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findUnique.mockResolvedValue({ id: 'd1', location: 'Medan' });
      await expect(service.update('d1', {} as any, user)).rejects.toThrow(ForbiddenException);
    });

    it('blocks PIC from moving device to unauthorized area', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findUnique.mockResolvedValue({ id: 'd1', location: 'Lampung' });
      await expect(service.update('d1', { location: 'Medan' } as any, user)).rejects.toThrow(ForbiddenException);
    });

    it('allows PIC to update device in their area', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findUnique.mockResolvedValue({ id: 'd1', location: 'Lampung' });
      mockPrisma.device.update.mockResolvedValue({ id: 'd1' });
      const result = await service.update('d1', { radioType: 'NEW' } as any, user);
      expect(result).toBeDefined();
    });

    it('throws NotFoundException for missing device', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findUnique.mockResolvedValue(null);
      await expect(service.update('missing', {} as any, user)).rejects.toThrow();
    });
  });

  describe('findOne', () => {
    it('blocks PIC from reading device in another area', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findUnique.mockResolvedValue({ id: 'd1', location: 'Medan' });
      await expect(service.findOne('d1', user)).rejects.toThrow(ForbiddenException);
    });

    it('allows PIC to read device in their area', async () => {
      const user = PIC_LAMPUNG();
      mockPrisma.device.findUnique.mockResolvedValue({ id: 'd1', location: 'Lampung' });
      const result = await service.findOne('d1', user);
      expect(result).toBeDefined();
    });
  });
});
