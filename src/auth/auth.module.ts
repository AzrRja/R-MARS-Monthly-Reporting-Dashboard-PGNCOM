import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
          throw new Error('JWT_SECRET environment variable is required');
        }
        if (secret === 'change-me-in-production-use-strong-secret' || secret === 'dev-jwt-secret-not-for-production-please-set-JWT_SECRET') {
          throw new Error('JWT_SECRET must be set to a strong, non-placeholder value');
        }
        return {
          secret,
          signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || '8h' } as any,
        };
      },
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  exports: [AuthService, JwtModule, PassportModule],
})
export class AuthModule {}
