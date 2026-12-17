import { Body, Controller, Get, Headers, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffWorkService } from './staff-work.service.js';
@ApiTags('Staff work')
@ApiBearerAuth('staff-session')
@Controller('admin/work')
export class StaffWorkController {
  constructor(private readonly work: StaffWorkService) {}
  @Get('mine') mine(@Headers('authorization') h: string) {
    return this.work.mine(h);
  }
  @Get(':kind/owners') owners(@Headers('authorization') h: string, @Param('kind') k: string) {
    return this.work.owners(h, k);
  }
  @Patch(':kind/:id/owner') assign(
    @Headers('authorization') h: string,
    @Param('kind') k: string,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.work.assignment(h, k, id, b);
  }
  @Get('leads/:id/follow-ups') list(@Headers('authorization') h: string, @Param('id') id: string) {
    return this.work.followUps(h, id);
  }
  @Post('leads/:id/follow-ups') schedule(
    @Headers('authorization') h: string,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.work.schedule(h, id, b);
  }
  @Patch('follow-ups/:id') update(
    @Headers('authorization') h: string,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.work.updateFollowUp(h, id, b);
  }
}
