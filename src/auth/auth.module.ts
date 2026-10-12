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
        if (!secret || secret === 'change-me-in-production-use-strong-secret') {
          if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
        }
        return {
          secret: secret || 'dev-jwt-secret-not-for-production-please-set-JWT_SECRET',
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
