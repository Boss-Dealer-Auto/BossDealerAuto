import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminService } from './admin.service.js';
import { MfaService } from './mfa.service.js';
import type { Request } from 'express';

@ApiTags('Admin foundation')
@Controller()
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly auth: AdminAuthService, private readonly mfa: MfaService) {}

  @ApiOperation({ summary: 'Staff login' })
  @ApiBody({ schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password' } } } })
  @Post('auth/login') login(@Body() body: unknown, @Req() request: Request) { return this.admin.login(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Start authenticator enrollment using a login challenge' })
  @ApiBody({ schema: { type: 'object', required: ['challenge'], properties: { challenge: { type: 'string' } } } })
  @Post('auth/mfa/setup/start') setup(@Body() body: unknown, @Req() request: Request) { return this.mfa.setup(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Confirm authenticator enrollment; recovery codes shown once; sign in again' })
  @ApiBody({ schema: { type: 'object', required: ['challenge', 'code'], properties: { challenge: { type: 'string' }, code: { type: 'string', pattern: '^\\d{6}$' } } } })
  @Post('auth/mfa/setup/confirm') confirm(@Body() body: unknown, @Req() request: Request) { return this.mfa.confirm(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Email a one-time code for first-time setup or email MFA sign-in' })
  @Post('auth/mfa/email/send') emailCode(@Body() body: unknown, @Req() request: Request) { return this.mfa.sendChallengeCode(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Confirm email MFA enrollment; recovery codes shown once; sign in again' })
  @Post('auth/mfa/email/setup/confirm') confirmEmail(@Body() body: unknown, @Req() request: Request) { return this.mfa.confirmEmail(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Exchange login challenge and emailed code for a full admin session' })
  @Post('auth/mfa/email/verify') verifyEmail(@Body() body: unknown, @Req() request: Request) { return this.mfa.verify(body, request.ip ?? 'unknown', 'email'); }

  @ApiOperation({ summary: 'Exchange login challenge and TOTP for a full admin session' })
  @ApiBody({ schema: { type: 'object', required: ['challenge', 'code'], properties: { challenge: { type: 'string' }, code: { type: 'string', pattern: '^\\d{6}$' } } } })
  @Post('auth/mfa/verify') verify(@Body() body: unknown, @Req() request: Request) { return this.mfa.verify(body, request.ip ?? 'unknown', 'totp'); }

  @ApiOperation({ summary: 'Exchange login challenge and one-time recovery code for a full admin session' })
  @ApiBody({ schema: { type: 'object', required: ['challenge', 'code'], properties: { challenge: { type: 'string' }, code: { type: 'string' } } } })
  @Post('auth/mfa/recovery/verify') recovery(@Body() body: unknown, @Req() request: Request) { return this.mfa.verify(body, request.ip ?? 'unknown', 'recovery'); }

  @ApiOperation({ summary: 'Request password reset; always generic response; email delivery requires a configured provider' })
  @ApiBody({ schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } })
  @Post('auth/password-reset/request') requestReset(@Body() body: unknown, @Req() request: Request) { return this.admin.requestReset(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Complete one-time password reset; MFA remains required' })
  @ApiBody({ schema: { type: 'object', required: ['token', 'newPassword'], properties: { token: { type: 'string' }, newPassword: { type: 'string', minLength: 12 } } } })
  @Post('auth/password-reset/confirm') resetPassword(@Body() body: unknown, @Req() request: Request) { return this.admin.resetPassword(body, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Accept one-time staff invitation and set password' })
  @ApiBody({ schema: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string' }, password: { type: 'string', format: 'password', minLength: 12 } } } })
  @Post('auth/accept-invitation') accept(@Body() body: unknown, @Req() request: Request) { return this.admin.accept(body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Current staff identity, roles and effective permissions' })
  @Get('auth/me') me(@Headers('authorization') token: string) { return this.admin.me(token); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Revoke current session' })
  @Post('auth/logout') logout(@Headers('authorization') token: string) { return this.admin.logout(token); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Revoke all sessions including current one' })
  @Post('auth/logout-all') logoutAll(@Headers('authorization') token: string) { return this.admin.logoutAll(token); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'List active sessions for current account' })
  @Get('auth/sessions') sessions(@Headers('authorization') token: string) { return this.admin.sessions(token); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Revoke one of your sessions' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Delete('auth/sessions/:id') revokeSession(@Headers('authorization') token: string, @Param('id') id: string) { return this.admin.revokeSession(token, id); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Change password after recent password and MFA proof' })
  @ApiBody({ schema: { type: 'object', required: ['password', 'code', 'newPassword'], properties: { password: { type: 'string' }, code: { type: 'string' }, newPassword: { type: 'string', minLength: 12 } } } })
  @Post('auth/security/password') changePassword(@Headers('authorization') token: string, @Body() body: unknown, @Req() request: Request) { return this.admin.changePassword(token, body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Email a one-time code to prove identity for security changes when email MFA is active' })
  @Post('auth/security/email/send') securityEmail(@Headers('authorization') token: string, @Req() request: Request) { return this.mfa.sendSecurityCode(token, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Start changing MFA method after password and current MFA proof' })
  @Post('auth/security/mfa/method/start') methodStart(@Headers('authorization') token: string, @Body() body: unknown, @Req() request: Request) { return this.admin.startMethodChange(token, body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Confirm new MFA method; rotate recovery codes and revoke sessions' })
  @Post('auth/security/mfa/method/confirm') methodConfirm(@Headers('authorization') token: string, @Body() body: unknown, @Req() request: Request) { return this.admin.confirmMethodChange(token, body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Start TOTP rotation after recent password and MFA proof' })
  @ApiBody({ schema: { type: 'object', required: ['password', 'code'], properties: { password: { type: 'string' }, code: { type: 'string' } } } })
  @Post('auth/security/mfa/rotate/start') rotateStart(@Headers('authorization') token: string, @Body() body: unknown, @Req() request: Request) { return this.admin.startRotation(token, body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Confirm TOTP rotation and replace recovery codes; sign in again' })
  @ApiBody({ schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', pattern: '^\\d{6}$' } } } })
  @Post('auth/security/mfa/rotate/confirm') rotateConfirm(@Headers('authorization') token: string, @Body() body: unknown, @Req() request: Request) { return this.admin.confirmRotation(token, body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Replace recovery codes after recent password and MFA proof' })
  @ApiBody({ schema: { type: 'object', required: ['password', 'code'], properties: { password: { type: 'string' }, code: { type: 'string' } } } })
  @Post('auth/security/recovery-codes/rotate') rotateCodes(@Headers('authorization') token: string, @Body() body: unknown, @Req() request: Request) { return this.admin.rotateRecoveryCodes(token, body, request.ip ?? 'unknown'); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Super Admin-assisted MFA reset, requires fresh MFA session and a reason' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['reason'], properties: { reason: { type: 'string' } } } })
  @Post('admin/staff/:id/mfa-reset') resetMfa(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) { return this.admin.resetMfa(token, id, body); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'List seeded roles and their permissions (users.read)' })
  @Get('admin/roles') async roles(@Headers('authorization') token: string) {
    await this.auth.require(token, 'users.read'); return this.admin.roles();
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Staff directory (users.read)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'role', required: false, enum: ['super_admin', 'sales_admin_staff', 'content_admin'] })
  @ApiQuery({ name: 'status', required: false, enum: ['active', 'suspended'] })
  @Get('admin/staff') async staff(@Headers('authorization') token: string, @Query() query: Record<string, string>) {
    await this.auth.require(token, 'users.read'); return this.admin.staff(query);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Staff directory counts (users.read)' })
  @Get('admin/staff/summary') async summary(@Headers('authorization') token: string) {
    await this.auth.require(token, 'users.read'); return this.admin.staffSummary();
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Pending invitations (users.read)' })
  @Get('admin/staff/invitations') async invitations(@Headers('authorization') token: string) {
    await this.auth.require(token, 'users.read'); return this.admin.invitations();
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Invite staff to an operational role (Super Admin)' })
  @ApiBody({ schema: { type: 'object', required: ['fullName', 'email', 'roleCode'], properties: { fullName: { type: 'string' }, email: { type: 'string', format: 'email' }, roleCode: { type: 'string', enum: ['sales_admin_staff', 'content_admin'] } } } })
  @Post('admin/staff/invitations') async invite(@Headers('authorization') token: string, @Body() body: unknown) {
    const actor = await this.auth.superAdmin(token); return this.admin.invite(body, actor);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Revoke a pending invitation (Super Admin)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Delete('admin/staff/invitations/:id') async revoke(@Headers('authorization') token: string, @Param('id') id: string) {
    const actor = await this.auth.superAdmin(token); return this.admin.revokeInvitation(id, actor);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Staff profile (users.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Get('admin/staff/:id') async profile(@Headers('authorization') token: string, @Param('id') id: string) {
    await this.auth.require(token, 'users.read'); return this.admin.profile(id);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Update staff name, role or active access (Super Admin)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', properties: { fullName: { type: 'string' }, roleCode: { type: 'string', enum: ['super_admin', 'sales_admin_staff', 'content_admin'] }, isActive: { type: 'boolean' } } } })
  @Patch('admin/staff/:id') async update(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.auth.superAdmin(token); return this.admin.updateStaff(id, body, actor);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Administrative audit history (Super Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'actorId', required: false, type: String })
  @ApiQuery({ name: 'entityType', required: false, type: String })
  @Get('admin/audit-logs') async audit(@Headers('authorization') token: string, @Query() query: Record<string, string>) {
    await this.auth.superAdmin(token); return this.admin.auditHistory(query);
  }
}
