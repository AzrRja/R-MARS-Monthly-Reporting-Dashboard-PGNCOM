import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, CreateUserDto } from './dto/login.dto';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async hashPassword(plain: string): Promise<string> {
    return bcrypt.hash(plain, BCRYPT_ROUNDS);
  }

  async verifyPassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  async createUser(dto: CreateUserDto) {
    const existing = await this.prisma.user.findFirst({ where: { OR: [{ username: dto.username }, ...(dto.email ? [{ email: dto.email }] : [])] } });
    if (existing) throw new ConflictException('Username or email already exists');
    if (!['ADMIN', 'PIC', 'VIEWER'].includes(dto.role)) throw new BadRequestException('Invalid role');
    const passwordHash = await this.hashPassword(dto.password);
    const user = await this.prisma.user.create({ data: { username: dto.username, email: dto.email || null, passwordHash, role: dto.role as any } });
    const { passwordHash: _, ...safe } = user as any;
    return safe;
  }

  async validateUser(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user) throw new UnauthorizedException('Username salah');
    const ok = await this.verifyPassword(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Password salah');
    return user;
  }

  async login(dto: LoginDto) {
    const user = await this.validateUser(dto.username, dto.password);
    const payload = { sub: user.id, username: user.username, role: user.role };
    const accessToken = this.jwt.sign(payload);
    const { passwordHash: _, ...safe } = user as any;
    return { accessToken, user: safe };
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) return null;
    const { passwordHash: _, ...safe } = user as any;
    return safe;
  }

  async listUsers() {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
    return users.map(u => { const { passwordHash: _, ...s } = u as any; return s; });
  }

  async resetPassword(userId: string, newPass: string) {
    if (!newPass || newPass.length < 6) throw new BadRequestException('Password minimal 6 karakter');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException('Pengguna tidak ditemukan');
    const passwordHash = await this.hashPassword(newPass);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    return { ok: true, message: 'Password berhasil diperbarui' };
  }
}
