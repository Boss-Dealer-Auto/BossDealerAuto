import { Global, Module } from '@nestjs/common';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminService } from './admin.service.js';
import { AdminController } from './admin.controller.js';
import { MfaService } from './mfa.service.js';
import { MfaCrypto } from './mfa-crypto.js';
import { PasswordMailService } from './password-mail.service.js';

@Global()
@Module({ controllers: [AdminController], providers: [AdminAuthService, AdminService, MfaService, MfaCrypto, PasswordMailService], exports: [AdminAuthService] })
export class AdminModule {}
