import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { jwtSecret } from '../config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

/**
 * AuthModule: see docs/design/arch/components.md, section 2.
 *
 * JwtModule is exported so the global guards (registered in AppModule) and
 * RealtimeGateway get the same JwtService. The algorithm is fixed for signing and
 * for checking; lifetimes are set per token in AuthService (D-AUTH-1).
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: jwtSecret(),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, PasswordService, JwtAuthGuard, RolesGuard],
  exports: [AuthService, PasswordService, JwtAuthGuard, RolesGuard, JwtModule],
})
export class AuthModule {}
