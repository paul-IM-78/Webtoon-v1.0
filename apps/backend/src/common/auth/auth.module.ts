import { Global, Module } from '@nestjs/common';
import { AuthTokenService } from './auth-token.service.js';
import { RolesGuard } from './roles.guard.js';

@Global()
@Module({
  providers: [AuthTokenService, RolesGuard],
  exports: [AuthTokenService, RolesGuard],
})
export class AuthModule {}
