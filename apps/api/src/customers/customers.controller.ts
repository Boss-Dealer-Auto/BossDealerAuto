import { Body, Controller, Get, Headers, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CustomersService } from './customers.service.js';

@ApiTags('Customer accounts')
@Controller('customer')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}
  @ApiOperation({ summary: 'Email a one-time customer sign-up or sign-in code' })
  @Post('auth/start') start(@Body() body: unknown, @Req() req: Request) { return this.customers.start(body, req.ip ?? 'unknown'); }
  @ApiOperation({ summary: 'Verify email code and create a customer session' })
  @Post('auth/verify') verify(@Body() body: unknown, @Req() req: Request) { return this.customers.verify(body, req.ip ?? 'unknown'); }
  @ApiOperation({ summary: 'Sign up or sign in with a verified Google ID token' })
  @Post('auth/google') google(@Body() body: unknown, @Req() req: Request) { return this.customers.google(body, req.ip ?? 'unknown'); }
  @ApiBearerAuth('customer-session')
  @Post('auth/logout') logout(@Headers('authorization') header: string) { return this.customers.logout(header); }
  @ApiBearerAuth('customer-session')
  @Post('auth/logout-others') logoutOthers(@Headers('authorization') header: string) { return this.customers.logoutOthers(header); }
  @ApiBearerAuth('customer-session')
  @Get('me') me(@Headers('authorization') header: string) { return this.customers.me(header); }
  @ApiBearerAuth('customer-session')
  @Patch('profile') profile(@Headers('authorization') header: string, @Body() body: unknown) { return this.customers.profile(header, body); }
  @ApiBearerAuth('customer-session')
  @Patch('notifications') notifications(@Headers('authorization') header: string, @Body() body: unknown) { return this.customers.notifications(header, body); }
  @ApiBearerAuth('customer-session')
  @Get('dashboard') dashboard(@Headers('authorization') header: string) { return this.customers.dashboard(header); }
  @ApiBearerAuth('customer-session')
  @Get('selling/:reference') selling(@Headers('authorization') header: string, @Param('reference') reference: string) { return this.customers.selling(header, reference); }
  @ApiBearerAuth('customer-session')
  @Get('enquiries/:id') enquiry(@Headers('authorization') header: string, @Param('id') id: string) { return this.customers.enquiry(header, id); }
  @ApiBearerAuth('customer-session')
  @ApiOperation({ summary: 'Submit a vehicle import enquiry linked to the signed-in customer' })
  @Post('imports') createImport(@Headers('authorization') header: string, @Body() body: unknown, @Req() req: Request) { return this.customers.createImport(header, body, req.ip ?? 'unknown'); }
  @ApiBearerAuth('customer-session')
  @ApiOperation({ summary: 'View your own import request and public status history' })
  @Get('imports/:reference') importDetail(@Headers('authorization') header: string, @Param('reference') reference: string) { return this.customers.importDetail(header, reference); }
}
