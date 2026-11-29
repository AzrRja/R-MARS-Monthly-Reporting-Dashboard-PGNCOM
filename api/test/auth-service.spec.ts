jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));

import { UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { AuthService } from '../src/auth/auth.service';

describe('AuthService (White-Box Branch & Path Coverage)', () => {
  let service: AuthService;
  let prisma: any;
  let jwt: any;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
    };
    jwt = { sign: jest.fn().mockReturnValue('signed-jwt-token') };
    service = new AuthService(prisma, jwt);
  });

  describe('validateUser', () => {
    it('throws UnauthorizedException("Username salah") when user is not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.validateUser('unknown', 'secret123')).rejects.toThrow(
        new UnauthorizedException('Username salah'),
      );
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { username: 'unknown' } });
    });

    it('throws UnauthorizedException("Password salah") when password does not match', async () => {
      const hash = await service.hashPassword('Correct@123');
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        username: 'admin',
        role: 'ADMIN',
        passwordHash: hash,
      });

      await expect(service.validateUser('admin', 'WrongPass')).rejects.toThrow(
        new UnauthorizedException('Password salah'),
      );
    });

    it('returns user record when username and password match', async () => {
      const hash = await service.hashPassword('Correct@123');
      const userRow = { id: 'u1', username: 'admin', role: 'ADMIN', passwordHash: hash };
      prisma.user.findUnique.mockResolvedValue(userRow);

      const res = await service.validateUser('admin', 'Correct@123');
      expect(res).toEqual(userRow);
    });
  });

  describe('login', () => {
    it('signs JWT payload and strips passwordHash from returned user', async () => {
      const hash = await service.hashPassword('Admin@123');
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        username: 'admin',
        role: 'ADMIN',
        email: 'admin@pgncom.co.id',
        passwordHash: hash,
      });

      const result = await service.login({ username: 'admin', password: 'Admin@123' });
      expect(jwt.sign).toHaveBeenCalledWith({ sub: 'u1', username: 'admin', role: 'ADMIN' });
      expect(result.accessToken).toBe('signed-jwt-token');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.username).toBe('admin');
    });
  });

  describe('createUser', () => {
    it('throws ConflictException when username or email already exists', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u-existing' });
      await expect(
        service.createUser({ username: 'admin', password: 'Password123', role: 'PIC' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws BadRequestException on invalid role', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      await expect(
        service.createUser({ username: 'pic1', password: 'Password123', role: 'SUPERADMIN' as any }),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates user with hashed password and strips passwordHash', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.create.mockImplementation(async ({ data }: any) => ({
        id: 'u2',
        ...data,
      }));

      const created = await service.createUser({
        username: 'pic_lampung',
        password: 'Password123',
        role: 'PIC',
        email: 'pic@pgncom.co.id',
      });
      expect(created).not.toHaveProperty('passwordHash');
      expect(created.username).toBe('pic_lampung');
      expect(created.role).toBe('PIC');
    });
  });

  describe('resetPassword', () => {
    it('throws BadRequestException when new password is shorter than 6 characters', async () => {
      await expect(service.resetPassword('u1', '12345')).rejects.toThrow(BadRequestException);
      await expect(service.resetPassword('u1', '')).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.resetPassword('missing', 'NewPass123')).rejects.toThrow(BadRequestException);
    });

    it('updates passwordHash and returns ok when valid', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', username: 'admin' });
      prisma.user.update.mockResolvedValue({ id: 'u1' });

      const res = await service.resetPassword('u1', 'NewPass123');
      expect(res).toEqual({ ok: true, message: 'Password berhasil diperbarui' });
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
      const updateArg = prisma.user.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'u1' });
      expect(await service.verifyPassword('NewPass123', updateArg.data.passwordHash)).toBe(true);
    });
  });
});
